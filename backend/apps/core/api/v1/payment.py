import logging
import uuid

import orjson
from config.utils import R400, fast_json
from django.views.decorators.csrf import csrf_exempt

from apps.core.decorators import jwt_auth
from apps.core.models import StarsTariff, Tariff, Transaction
from apps.core.services.payment import (
    complete_yookassa_transaction,
    create_telegram_stars_invoice,
    create_yookassa_payment,
    get_yookassa_payment,
)

logger = logging.getLogger(__name__)


@jwt_auth(methods=["GET"])
async def tariff_list_view(request):
    provider = request.GET.get("provider", Transaction.ProviderChoices.YOOKASSA)

    if provider == Transaction.ProviderChoices.TELEGRAM_STARS:
        tariffs = [
            {
                "id": t["id"],
                "name": t["name"],
                "cost": t["cost"],
                "reward": t["reward"],
                "photo": f"/media/{t['photo']}" if t["photo"] else None,
                "currency": "XTR",
            }
            async for t in StarsTariff.objects.filter(is_active=True)
            .order_by("sort_order", "cost")
            .values()
        ]
    else:
        tariffs = [
            {
                "id": t["id"],
                "name": t["name"],
                "cost": float(t["cost"]),
                "reward": t["reward"],
                "photo": f"/media/{t['photo']}" if t["photo"] else None,
                "currency": "RUB",
            }
            async for t in Tariff.objects.filter(is_active=True)
            .order_by("sort_order", "cost")
            .values()
        ]

    return fast_json(tariffs)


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

    transaction = await Transaction.objects.acreate(
        user_id=request.user_id,
        tariff_id=tariff.id,
        provider=Transaction.ProviderChoices.YOOKASSA,
        amount=tariff.cost,
        reward=tariff.reward,
        status=Transaction.StatusChoices.PENDING,
    )

    description = f"Оплата тарифа «{tariff.name}» (ID: {request.user_id})"
    try:
        yk_payment = await create_yookassa_payment(
            float(tariff.cost), transaction.id, description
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

    transaction = await Transaction.objects.acreate(
        user_id=request.user_id,
        stars_tariff_id=tariff.id,
        provider=Transaction.ProviderChoices.TELEGRAM_STARS,
        amount=tariff.cost,
        reward=tariff.reward,
        status=Transaction.StatusChoices.PENDING,
    )

    description = f"Начисление {tariff.reward} монет по тарифу «{tariff.name}»"
    try:
        invoice_url = await create_telegram_stars_invoice(
            title=tariff.name,
            description=description,
            payload=str(transaction.id),
            stars_amount=tariff.cost,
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

    # Если вебхук ещё не дошёл (или локальная разработка), безопасно сверяем статус с API ЮKassa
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

        if not yk_payment_id or event_type not in ("payment.succeeded", "payment.canceled"):
            return R400

        actual_payment = await get_yookassa_payment(yk_payment_id)

        tx = await Transaction.objects.filter(
            provider_payment_id=yk_payment_id,
            provider=Transaction.ProviderChoices.YOOKASSA,
        ).values("id", "status").afirst()

        if not tx:
            return fast_json({"status": "not found"}, status=200)

        if tx["status"] != Transaction.StatusChoices.PENDING:
            return fast_json({"status": "already processed"}, status=200)

        if (
            (actual_payment.status == "succeeded" and event_type == "payment.succeeded")
            or (actual_payment.status == "canceled" and event_type == "payment.canceled")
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
