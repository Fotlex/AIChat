import logging
from decimal import Decimal

import orjson
from config.utils import R400, fast_json
from django.views.decorators.csrf import csrf_exempt

from apps.core.decorators import jwt_auth
from apps.core.models import StarsTariff, Tariff, Transaction
from apps.core.services.payment import (
    calculate_discounted_rub,
    calculate_discounted_stars,
    complete_yookassa_transaction,
    create_telegram_stars_invoice,
    create_yookassa_payment,
    get_active_discount_usage,
    get_yookassa_payment,
)

logger = logging.getLogger(__name__)


@jwt_auth(methods=["GET"])
async def tariff_list_view(request):
    provider = request.GET.get("provider", Transaction.ProviderChoices.YOOKASSA)

    active_usage = await get_active_discount_usage(request.user_id)
    discount_percent = active_usage.promocode.discount_percent if active_usage else 0
    active_discount = (
        {
            "code": active_usage.promocode.code,
            "discount_percent": discount_percent,
        }
        if active_usage
        else None
    )

    if provider == Transaction.ProviderChoices.TELEGRAM_STARS:
        tariffs = []
        async for t in (
            StarsTariff.objects.filter(is_active=True)
            .order_by("sort_order", "cost")
            .values()
        ):
            original_cost = int(t["cost"])
            final_cost = calculate_discounted_stars(original_cost, discount_percent)
            tariffs.append(
                {
                    "id": t["id"],
                    "name": t["name"],
                    "cost": final_cost,
                    "original_cost": original_cost,
                    "discount_percent": discount_percent if final_cost < original_cost else 0,
                    "reward": t["reward"],
                    "photo": f"/media/{t['photo']}" if t["photo"] else None,
                    "currency": "XTR",
                }
            )
    else:
        tariffs = []
        async for t in (
            Tariff.objects.filter(is_active=True)
            .order_by("sort_order", "cost")
            .values()
        ):
            original_cost = t["cost"]
            final_cost = calculate_discounted_rub(original_cost, discount_percent)
            tariffs.append(
                {
                    "id": t["id"],
                    "name": t["name"],
                    "cost": float(final_cost),
                    "original_cost": float(original_cost),
                    "discount_percent": discount_percent if final_cost < original_cost else 0,
                    "reward": t["reward"],
                    "photo": f"/media/{t['photo']}" if t["photo"] else None,
                    "currency": "RUB",
                }
            )

    return fast_json(
        {
            "items": tariffs,
            "active_discount": active_discount,
        }
    )


@jwt_auth(methods=["POST"])
async def create_payment_view(request):
    try:
        data = orjson.loads(request.body)
        tariff_id = data.get("tariff_id")
    except orjson.JSONDecodeError:
        return R400

    tariff = await Tariff.objects.filter(id=tariff_id, is_active=True).afirst()
    if not tariff:
        return fast_json({"error": "Tariff not found"}, status=404)

    active_usage = await get_active_discount_usage(request.user_id)
    discount_percent = active_usage.promocode.discount_percent if active_usage else 0
    final_amount = calculate_discounted_rub(tariff.cost, discount_percent)
    applied_discount = discount_percent if final_amount < tariff.cost else 0

    transaction = await Transaction.objects.acreate(
        user_id=request.user_id,
        tariff_id=tariff.id,
        promocode_usage=active_usage if applied_discount else None,
        provider=Transaction.ProviderChoices.YOOKASSA,
        original_amount=tariff.cost,
        discount_percent=applied_discount,
        amount=final_amount,
        reward=tariff.reward,
        status=Transaction.StatusChoices.PENDING,
    )

    discount_note = f" со скидкой {applied_discount}%" if applied_discount else ""
    description = (
        f"Оплата тарифа «{tariff.name}»{discount_note} (ID: {request.user_id})"
    )
    try:
        yk_payment = await create_yookassa_payment(
            final_amount, transaction.id, description
        )
    except Exception as e:
        logger.error("Failed to create YooKassa payment: %s", str(e), exc_info=True)
        await Transaction.objects.filter(id=transaction.id).aupdate(
            status=Transaction.StatusChoices.FAILED
        )
        return fast_json({"error": "Ошибка создания платежа ЮKassa"}, status=400)

    await Transaction.objects.filter(id=transaction.id).aupdate(
        provider_payment_id=yk_payment.id
    )

    return fast_json(
        {
            "transaction_id": str(transaction.id),
            "payment_url": yk_payment.confirmation.confirmation_url,
        }
    )


@jwt_auth(methods=["POST"])
async def create_stars_payment_view(request):
    try:
        data = orjson.loads(request.body)
        tariff_id = data.get("tariff_id")
    except orjson.JSONDecodeError:
        return R400

    tariff = await StarsTariff.objects.filter(id=tariff_id, is_active=True).afirst()
    if not tariff:
        return fast_json({"error": "Tariff not found"}, status=404)

    active_usage = await get_active_discount_usage(request.user_id)
    discount_percent = active_usage.promocode.discount_percent if active_usage else 0
    final_stars = calculate_discounted_stars(tariff.cost, discount_percent)
    applied_discount = discount_percent if final_stars < tariff.cost else 0

    transaction = await Transaction.objects.acreate(
        user_id=request.user_id,
        stars_tariff_id=tariff.id,
        promocode_usage=active_usage if applied_discount else None,
        provider=Transaction.ProviderChoices.TELEGRAM_STARS,
        original_amount=Decimal(tariff.cost),
        discount_percent=applied_discount,
        amount=Decimal(final_stars),
        reward=tariff.reward,
        status=Transaction.StatusChoices.PENDING,
    )

    discount_note = f" (скидка {applied_discount}%)" if applied_discount else ""
    description = (
        f"Начисление {tariff.reward} монет по тарифу «{tariff.name}»{discount_note}"
    )
    try:
        invoice_url = await create_telegram_stars_invoice(
            title=tariff.name,
            description=description,
            payload=str(transaction.id),
            stars_amount=final_stars,
        )
    except Exception as e:
        logger.error("Failed to create Telegram Stars invoice: %s", str(e), exc_info=True)
        await Transaction.objects.filter(id=transaction.id).aupdate(
            status=Transaction.StatusChoices.FAILED
        )
        return fast_json({"error": "Ошибка создания счета Telegram Stars"}, status=400)

    return fast_json(
        {
            "transaction_id": str(transaction.id),
            "invoice_url": invoice_url,
        }
    )


@jwt_auth(methods=["GET"])
async def payment_status_view(request, transaction_id):
    tx = (
        await Transaction.objects.filter(id=transaction_id, user_id=request.user_id)
        .values("id", "status", "provider", "provider_payment_id")
        .afirst()
    )
    if not tx:
        return fast_json({"error": "Transaction not found"}, status=404)

    if (
        tx["status"] == Transaction.StatusChoices.PENDING
        and tx["provider"] == Transaction.ProviderChoices.YOOKASSA
        and tx["provider_payment_id"]
    ):
        try:
            actual_payment = await get_yookassa_payment(tx["provider_payment_id"])
            if actual_payment.status in ("succeeded", "canceled"):
                result_status = await complete_yookassa_transaction(
                    tx["id"],
                    actual_payment.status,
                    getattr(actual_payment.amount, "value", None),
                    getattr(actual_payment.amount, "currency", None),
                    getattr(actual_payment, "metadata", None),
                )
                if result_status in (
                    Transaction.StatusChoices.SUCCESS,
                    Transaction.StatusChoices.FAILED,
                ):
                    return fast_json({"status": result_status})
        except Exception as e:
            logger.warning("Failed to verify YooKassa status: %s", str(e))

    return fast_json({"status": tx["status"]})


@csrf_exempt
async def yookassa_webhook_view(request):
    if request.method != "POST":
        return R400

    try:
        event_json = orjson.loads(request.body)

        yk_payment_id = event_json.get("object", {}).get("id")
        event_type = event_json.get("event")

        if not yk_payment_id or event_type not in (
            "payment.succeeded",
            "payment.canceled",
        ):
            return R400

        actual_payment = await get_yookassa_payment(yk_payment_id)

        tx = (
            await Transaction.objects.filter(
                provider_payment_id=yk_payment_id,
                provider=Transaction.ProviderChoices.YOOKASSA,
            )
            .values("id", "status")
            .afirst()
        )

        if not tx:
            return fast_json({"status": "not found"}, status=200)

        if tx["status"] != Transaction.StatusChoices.PENDING:
            return fast_json({"status": "already processed"}, status=200)

        if (
            actual_payment.status == "succeeded" and event_type == "payment.succeeded"
        ) or (
            actual_payment.status == "canceled" and event_type == "payment.canceled"
        ):
            await complete_yookassa_transaction(
                tx["id"],
                actual_payment.status,
                getattr(actual_payment.amount, "value", None),
                getattr(actual_payment.amount, "currency", None),
                getattr(actual_payment, "metadata", None),
            )

        return fast_json({"status": "ok"}, status=200)

    except Exception:
        return fast_json({"error": "bad request"}, status=400)
