from datetime import timedelta

from aiogram import Router, types
from aiogram.enums import ParseMode
from aiogram.filters import Command
from asgiref.sync import sync_to_async
from django.db import transaction
from django.utils import timezone

from apps.core.models import User, WebLoginCode
from apps.core.services.auth import (
    check_rate_limit_sync,
    generate_six_digit_code,
    hash_login_code,
)

router = Router()

CODE_TTL_MINUTES = 5


def _issue_web_login_code_sync(tg_id: int, tg_username: str | None) -> tuple[str | None, str | None]:
    if not check_rate_limit_sync(f"bot_login_gen:{tg_id}", limit=5, window_seconds=600):
        return None, "Слишком частые запросы кода. Подождите несколько минут."

    now = timezone.now()
    base_username = (tg_username or f"user_{tg_id}")[:64]

    with transaction.atomic():
        user = User.objects.select_for_update().filter(id=tg_id).first()
        if not user:
            user = User.objects.create(
                id=tg_id,
                username=base_username,
                balance=1000,
            )
        elif not user.is_active:
            return None, "Ваш аккаунт заблокирован."

        WebLoginCode.objects.filter(user=user, is_used=False).update(is_used=True)

        code = ""
        code_hash = ""
        for _ in range(10):
            candidate = generate_six_digit_code()
            candidate_hash = hash_login_code(candidate)
            exists = WebLoginCode.objects.filter(
                code_hash=candidate_hash,
                is_used=False,
                expires_at__gt=now,
            ).exists()
            if not exists:
                code = candidate
                code_hash = candidate_hash
                break

        if not code:
            return None, "Не удалось сгенерировать код. Попробуйте ещё раз."

        WebLoginCode.objects.create(
            user=user,
            code_hash=code_hash,
            expires_at=now + timedelta(minutes=CODE_TTL_MINUTES),
        )
        return code, None


issue_web_login_code = sync_to_async(_issue_web_login_code_sync)


async def send_web_login_code(message: types.Message) -> None:
    if not message.from_user or message.from_user.is_bot:
        return

    code, error_msg = await issue_web_login_code(
        message.from_user.id,
        message.from_user.username,
    )

    if error_msg or not code:
        await message.answer(error_msg or "Ошибка генерации кода.")
        return

    await message.answer(
        text=(
            "🔐 <b>Код для входа в веб-версию:</b>\n\n"
            f"<code>{code}</code>\n\n"
            f"Нажмите на код, чтобы скопировать. Код действует {CODE_TTL_MINUTES} минут и работает один раз.\n"
            "⚠️ <i>Никому не передавайте этот код!</i>"
        ),
        parse_mode=ParseMode.HTML,
    )


@router.message(Command("login"))
async def cmd_login(message: types.Message):
    await send_web_login_code(message)