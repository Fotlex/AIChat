import hashlib
import hmac
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone as dt_timezone
from urllib.parse import parse_qsl

import jwt
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.core.models import RateLimitEntry, UserSession

TELEGRAM_STATIC_SECRET = hmac.new(
    b"WebAppData", settings.TELEGRAM_BOT_TOKEN.encode(), hashlib.sha256
).digest()

ACCESS_TOKEN_TTL = timedelta(minutes=15)
REFRESH_TOKEN_TTL = timedelta(days=7)
REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth/"


def validate_telegram_init_data(init_data: str) -> dict | None:
    try:
        parsed_data = dict(parse_qsl(init_data))
        if "hash" not in parsed_data:
            return None

        auth_date = int(parsed_data.get("auth_date", 0))
        current_time = int(time.time())

        if abs(current_time - auth_date) > 86400:
            return None

        hash_value = parsed_data.pop("hash")
        data_check_string = "\n".join(
            f"{k}={v}" for k, v in sorted(parsed_data.items())
        )

        calculated_hash = hmac.new(
            TELEGRAM_STATIC_SECRET, data_check_string.encode(), hashlib.sha256
        ).hexdigest()

        if hmac.compare_digest(calculated_hash, hash_value):
            return parsed_data
        return None
    except Exception:
        return None


def hash_login_code(code: str) -> str:
    return hmac.new(
        settings.SECRET_KEY.encode(), code.encode(), hashlib.sha256
    ).hexdigest()


def generate_tokens(
    user_id: int,
    session_id: str | None = None,
    refresh_jti: str | None = None,
) -> dict:
    now = datetime.now(dt_timezone.utc)
    access_exp = now + ACCESS_TOKEN_TTL
    refresh_exp = now + REFRESH_TOKEN_TTL

    access_token = jwt.encode(
        {"user_id": user_id, "exp": access_exp, "type": "access"},
        settings.SECRET_KEY,
        algorithm="HS256",
    )

    refresh_payload = {
        "user_id": user_id,
        "exp": refresh_exp,
        "type": "refresh",
    }
    if session_id and refresh_jti:
        refresh_payload["sid"] = str(session_id)
        refresh_payload["jti"] = str(refresh_jti)

    refresh_token = jwt.encode(
        refresh_payload,
        settings.SECRET_KEY,
        algorithm="HS256",
    )

    return {"access": access_token, "refresh": refresh_token}


def create_user_session_sync(user_id: int, client_type: str) -> dict:
    now = timezone.now()
    session = UserSession.objects.create(
        user_id=user_id,
        client_type=client_type,
        refresh_jti=uuid.uuid4(),
        expires_at=now + REFRESH_TOKEN_TTL,
    )
    return generate_tokens(
        user_id=user_id,
        session_id=str(session.id),
        refresh_jti=str(session.refresh_jti),
    )


def rotate_user_session_sync(payload: dict) -> dict | None:
    user_id = payload.get("user_id")
    sid = payload.get("sid")
    jti = payload.get("jti")

    if not user_id:
        return None

    if not sid or not jti:
        return generate_tokens(user_id)

    now = timezone.now()
    with transaction.atomic():
        session = (
            UserSession.objects.select_for_update()
            .select_related("user")
            .filter(id=sid, user_id=user_id)
            .first()
        )
        if not session or session.is_revoked or session.expires_at <= now:
            return None

        if not session.user.is_active:
            return None

        if not hmac.compare_digest(str(session.refresh_jti), str(jti)):
            session.is_revoked = True
            session.save(update_fields=["is_revoked", "updated_at"])
            return None

        new_jti = uuid.uuid4()
        session.refresh_jti = new_jti
        session.expires_at = now + REFRESH_TOKEN_TTL
        session.save(update_fields=["refresh_jti", "expires_at", "updated_at"])

        return generate_tokens(
            user_id=user_id,
            session_id=str(session.id),
            refresh_jti=str(new_jti),
        )


def revoke_session_sync(refresh_token: str) -> None:
    try:
        payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("type") != "refresh":
            return
        sid = payload.get("sid")
        if sid:
            UserSession.objects.filter(id=sid).update(is_revoked=True)
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        pass


def check_rate_limit_sync(key: str, limit: int, window_seconds: int, increment: bool = True) -> bool:
    """Возвращает True, если запрос разрешён; False, если превышен лимит."""
    now = timezone.now()
    window_delta = timedelta(seconds=window_seconds)

    with transaction.atomic():
        entry, created = RateLimitEntry.objects.select_for_update().get_or_create(
            key=key,
            defaults={"count": 0, "window_start": now},
        )
        if not created and (now - entry.window_start) >= window_delta:
            entry.count = 0
            entry.window_start = now

        if entry.count >= limit:
            return False

        if increment:
            entry.count += 1
            entry.save(update_fields=["count", "window_start"])
        return True


def reset_rate_limit_sync(key: str) -> None:
    RateLimitEntry.objects.filter(key=key).delete()


def generate_six_digit_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"
