import uuid
from decimal import ROUND_HALF_UP, Decimal

from aiogram.types import LabeledPrice
from asgiref.sync import sync_to_async
from django.conf import settings
from django.db import transaction as db_transaction
from django.db.models import F, Q
from django.utils import timezone
from yookassa import Configuration, Payment

from apps.bot.engine import bot
from apps.core.models import PromocodeUsage, Transaction, User

Configuration.account_id = settings.YOOKASSA_SHOP_ID
Configuration.secret_key = settings.YOOKASSA_SECRET_KEY


def calculate_discounted_rub(cost: Decimal, discount_percent: int) -> Decimal:
    if discount_percent <= 0:
        return cost
    discounted = (
        cost * Decimal(100 - discount_percent) / Decimal(100)
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return min(cost, max(Decimal("1.00"), discounted))


def calculate_discounted_stars(cost: int, discount_percent: int) -> int:
    if discount_percent <= 0:
        return cost
    discounted = int(
        (Decimal(cost) * Decimal(100 - discount_percent) / Decimal(100)).quantize(
            Decimal("1"), rounding=ROUND_HALF_UP
        )
    )
    return min(cost, max(1, discounted))


async def get_active_discount_usage(user_id: int) -> PromocodeUsage | None:
    now = timezone.now()
    return (
        await PromocodeUsage.objects.select_related("promocode")
        .filter(
            user_id=user_id,
            is_discount_used=False,
            promocode__discount_percent__gt=0,
            promocode__is_active=True,
        )
        .filter(
            Q(promocode__expires_at__isnull=True)
            | Q(promocode__expires_at__gt=now)
        )
        .order_by("-promocode__discount_percent", "created_at")
        .afirst()
    )


@sync_to_async
def create_yookassa_payment(
    amount: float | Decimal,
    transaction_id: uuid.UUID | str,
    description: str,
    return_url: str | None = None,
):
    target_return_url = (
        return_url or f"{settings.APP_URL.rstrip('/')}/store?tx={transaction_id}"
    )
    payment = Payment.create(
        {
            "amount": {"value": f"{Decimal(str(amount)):.2f}", "currency": "RUB"},
            "confirmation": {"type": "redirect", "return_url": target_return_url},
            "capture": True,
            "description": description,
            "metadata": {"transaction_id": str(transaction_id)},
        },
        str(uuid.uuid4()),
    )
    return payment


@sync_to_async
def get_yookassa_payment(payment_id: str):
    return Payment.find_one(payment_id)


def _complete_yookassa_transaction_sync(
    transaction_id: uuid.UUID,
    yk_status: str,
    yk_amount_value: str | None,
    yk_currency: str | None,
    yk_metadata: dict | None,
) -> str:
    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .filter(
                id=transaction_id,
                provider=Transaction.ProviderChoices.YOOKASSA,
            )
            .first()
        )
        if not tx:
            return "not_found"

        if tx.status != Transaction.StatusChoices.PENDING:
            return tx.status

        if yk_status == "succeeded":
            if yk_metadata and yk_metadata.get("transaction_id") not in (
                None,
                str(tx.id),
            ):
                return "mismatch"

            if yk_currency != "RUB" or yk_amount_value is None:
                return "mismatch"

            if Decimal(str(yk_amount_value)) != tx.amount:
                return "mismatch"

            User.objects.filter(id=tx.user_id).update(
                balance=F("balance") + tx.reward
            )
            tx.status = Transaction.StatusChoices.SUCCESS
            tx.save(update_fields=["status", "updated_at"])

            if tx.promocode_usage_id:
                PromocodeUsage.objects.filter(
                    id=tx.promocode_usage_id, is_discount_used=False
                ).update(is_discount_used=True, used_at=timezone.now())

            return Transaction.StatusChoices.SUCCESS

        if yk_status == "canceled":
            tx.status = Transaction.StatusChoices.FAILED
            tx.save(update_fields=["status", "updated_at"])
            return Transaction.StatusChoices.FAILED

        return tx.status


complete_yookassa_transaction = sync_to_async(_complete_yookassa_transaction_sync)


async def create_telegram_stars_invoice(
    title: str,
    description: str,
    payload: str,
    stars_amount: int,
) -> str:
    safe_title = title[:32] or "Пополнение баланса"
    safe_description = description[:255] or safe_title
    return await bot.create_invoice_link(
        title=safe_title,
        description=safe_description,
        payload=payload,
        provider_token="",
        currency="XTR",
        prices=[LabeledPrice(label=safe_title, amount=stars_amount)],
    )
    