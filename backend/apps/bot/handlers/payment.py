import logging
import uuid

from aiogram import F, Router, types
from asgiref.sync import sync_to_async
from django.db import transaction as db_transaction
from django.db.models import F as DBF
from django.utils import timezone

from apps.core.models import PromocodeUsage, Transaction, User

router = Router()
logger = logging.getLogger(__name__)


@router.pre_checkout_query()
async def process_pre_checkout_query(pre_checkout_query: types.PreCheckoutQuery):
    try:
        tx_id = uuid.UUID(pre_checkout_query.invoice_payload)
    except ValueError:
        await pre_checkout_query.answer(
            ok=False, error_message="Некорректный идентификатор транзакции."
        )
        return

    tx = await Transaction.objects.filter(
        id=tx_id,
        provider=Transaction.ProviderChoices.TELEGRAM_STARS,
        status=Transaction.StatusChoices.PENDING,
    ).afirst()

    if not tx:
        await pre_checkout_query.answer(
            ok=False, error_message="Транзакция не найдена или уже обработана."
        )
        return

    if tx.promocode_usage_id:
        usage_already_used = await PromocodeUsage.objects.filter(
            id=tx.promocode_usage_id, is_discount_used=True
        ).aexists()
        if usage_already_used:
            await pre_checkout_query.answer(
                ok=False,
                error_message="Скидка по этому промокоду уже была использована.",
            )
            return

    if int(tx.amount) != pre_checkout_query.total_amount:
        await pre_checkout_query.answer(
            ok=False, error_message="Сумма платежа не совпадает с тарифом."
        )
        return

    await pre_checkout_query.answer(ok=True)


def _complete_stars_transaction_sync(
    transaction_id: uuid.UUID, charge_id: str, total_amount: int
) -> bool:
    with db_transaction.atomic():
        tx = (
            Transaction.objects.select_for_update()
            .filter(
                id=transaction_id,
                provider=Transaction.ProviderChoices.TELEGRAM_STARS,
            )
            .first()
        )
        if not tx or tx.status != Transaction.StatusChoices.PENDING:
            return False

        if int(tx.amount) != total_amount:
            return False

        User.objects.filter(id=tx.user_id).update(balance=DBF("balance") + tx.reward)
        tx.status = Transaction.StatusChoices.SUCCESS
        tx.provider_payment_id = charge_id
        tx.save(update_fields=["status", "provider_payment_id", "updated_at"])

        if tx.promocode_usage_id:
            PromocodeUsage.objects.filter(
                id=tx.promocode_usage_id, is_discount_used=False
            ).update(is_discount_used=True, used_at=timezone.now())

        return True


complete_stars_transaction = sync_to_async(_complete_stars_transaction_sync)


@router.message(F.successful_payment)
async def process_successful_payment(message: types.Message):
    payment = message.successful_payment
    if not payment:
        return

    try:
        tx_id = uuid.UUID(payment.invoice_payload)
    except ValueError:
        logger.error("Invalid invoice_payload: %s", payment.invoice_payload)
        return

    await complete_stars_transaction(
        tx_id,
        payment.telegram_payment_charge_id,
        payment.total_amount,
    )