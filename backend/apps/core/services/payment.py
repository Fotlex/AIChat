import uuid

from aiogram.types import LabeledPrice
from asgiref.sync import sync_to_async
from django.conf import settings
from yookassa import Configuration, Payment

from apps.bot.engine import bot

Configuration.account_id = settings.YOOKASSA_SHOP_ID
Configuration.secret_key = settings.YOOKASSA_SECRET_KEY


@sync_to_async
def create_yookassa_payment(amount: float, transaction_id: str, description: str):
    payment = Payment.create(
        {
            "amount": {"value": f"{amount:.2f}", "currency": "RUB"},
            "confirmation": {"type": "redirect", "return_url": settings.APP_URL},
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