import re
from urllib.parse import urlparse

import jwt
import orjson
from asgiref.sync import sync_to_async
from config.utils import R400, R401, R403, R405, fast_json
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from apps.bot.config_cache import BotConfigCache
from apps.core.models import User, UserSession, WebLoginCode
from apps.core.services.auth import (
    REFRESH_COOKIE_NAME,
    REFRESH_COOKIE_PATH,
    REFRESH_TOKEN_TTL,
    check_rate_limit_sync,
    create_user_session_sync,
    hash_login_code,
    reset_rate_limit_sync,
    revoke_session_sync,
    rotate_user_session_sync,
    validate_telegram_init_data,
)
from apps.core.services.referral import process_referral_async

create_user_session = sync_to_async(create_user_session_sync)
rotate_user_session = sync_to_async(rotate_user_session_sync)
revoke_session = sync_to_async(revoke_session_sync)
check_rate_limit = sync_to_async(check_rate_limit_sync)
reset_rate_limit = sync_to_async(reset_rate_limit_sync)


def _get_client_ip(request) -> str:
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()[:64]
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        return xff.split(",")[-1].strip()[:64]
    return (request.META.get("REMOTE_ADDR") or "0.0.0.0")[:64]


def _is_same_origin(request) -> bool:
    origin = request.headers.get("Origin") or request.headers.get("Referer")
    if not origin:
        return True
    try:
        parsed = urlparse(origin)
        origin_host = parsed.hostname
        if not origin_host:
            return False
        app_host = urlparse(settings.APP_URL).hostname
        request_host = request.get_host().split(":")[0]
        allowed = set(settings.ALLOWED_HOSTS) | {request_host}
        if app_host:
            allowed.add(app_host)
        return origin_host in allowed or "*" in allowed
    except Exception:
        return False


def _set_refresh_cookie(response, refresh_token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=int(REFRESH_TOKEN_TTL.total_seconds()),
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
        path=REFRESH_COOKIE_PATH,
    )


def _delete_refresh_cookie(response) -> None:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        samesite="Lax",
    )


async def web_auth_config_view(request):
    if request.method != "GET":
        return R405
    username = await BotConfigCache.get_bot_username()
    return fast_json(
        {
            "bot_username": username,
            "bot_url": f"https://t.me/{username}" if username else None,
        }
    )


@csrf_exempt
async def telegram_auth_view(request):
    if request.method != "POST":
        return R405

    client_ip = _get_client_ip(request)
    if not await check_rate_limit(f"tg_auth:{client_ip}", limit=30, window_seconds=60):
        return fast_json({"error": "Слишком много запросов"}, status=429)

    try:
        data = orjson.loads(request.body)
        init_data = data.get("initData")

        if not init_data:
            return R400

        validated_data = validate_telegram_init_data(init_data)
        if not validated_data:
            return fast_json({"error": "Invalid signature or expired data"}, status=401)

        tg_user_str = validated_data.get("user")
        if not tg_user_str:
            return R400

        tg_user = orjson.loads(tg_user_str)
        tg_id = tg_user.get("id")
        tg_username = tg_user.get("username")

        start_param = validated_data.get("start_param", "")
        referrer_id = None
        if start_param:
            try:
                clean_param = start_param.replace("ref_", "")
                referrer_id = int(clean_param)
            except ValueError:
                pass

        user = await User.objects.filter(id=tg_id).afirst()
        is_new_user = False

        if not user:
            base_username = tg_username if tg_username else f"user_{tg_id}"
            try:
                user = await User.objects.acreate(
                    id=tg_id, username=base_username[:64], balance=1000
                )
                is_new_user = True
            except IntegrityError:
                user = await User.objects.filter(id=tg_id).afirst()

        if not user or not user.is_active:
            return R403

        if is_new_user and referrer_id:
            await process_referral_async(referred_id=user.id, referrer_id=referrer_id)

        tokens = await create_user_session(
            user.id, UserSession.ClientType.TELEGRAM_WEBAPP
        )
        return fast_json(tokens, status=200)

    except Exception:
        return fast_json({"error": "Internal auth error"}, status=400)


def _verify_web_code_sync(code_hash: str) -> tuple[User | None, str | None]:
    now = timezone.now()
    with transaction.atomic():
        login_code = (
            WebLoginCode.objects.select_for_update()
            .select_related("user")
            .filter(code_hash=code_hash, is_used=False, expires_at__gt=now)
            .first()
        )
        if not login_code:
            return None, "Неверный или просроченный код"

        if not login_code.user.is_active:
            return None, "Аккаунт заблокирован"

        login_code.is_used = True
        login_code.save(update_fields=["is_used", "updated_at"])
        return login_code.user, None


verify_web_code = sync_to_async(_verify_web_code_sync)


@csrf_exempt
async def web_login_verify_view(request):
    if request.method != "POST":
        return R405

    if not _is_same_origin(request):
        return R403

    client_ip = _get_client_ip(request)
    rate_key = f"web_login_fail:{client_ip}"
    if not await check_rate_limit(rate_key, limit=5, window_seconds=300, increment=False):
        return fast_json(
            {"error": "Слишком много неверных попыток. Подождите 5 минут."},
            status=429,
        )

    try:
        data = orjson.loads(request.body)
    except orjson.JSONDecodeError:
        return R400

    raw_code = re.sub(r"\s+", "", str(data.get("code", "")))
    if not re.fullmatch(r"\d{6}", raw_code):
        await check_rate_limit(rate_key, limit=5, window_seconds=300, increment=True)
        return fast_json({"error": "Введите 6-значный код из Telegram"}, status=400)

    code_hash = hash_login_code(raw_code)
    user, error_msg = await verify_web_code(code_hash)

    if error_msg or not user:
        await check_rate_limit(rate_key, limit=5, window_seconds=300, increment=True)
        status_code = 403 if error_msg == "Аккаунт заблокирован" else 401
        return fast_json({"error": error_msg or "Неверный код"}, status=status_code)

    await reset_rate_limit(rate_key)

    tokens = await create_user_session(user.id, UserSession.ClientType.WEB)
    response = fast_json(
        {
            "access": tokens["access"],
            "user": {
                "id": user.id,
                "username": user.username,
                "balance": user.balance,
            },
        },
        status=200,
    )
    _set_refresh_cookie(response, tokens["refresh"])
    return response


@csrf_exempt
async def refresh_token_view(request):
    if request.method != "POST":
        return R405

    cookie_refresh = request.COOKIES.get(REFRESH_COOKIE_NAME)
    body_refresh = None
    if request.body:
        try:
            data = orjson.loads(request.body)
            body_refresh = data.get("refresh")
        except orjson.JSONDecodeError:
            return R400

    using_cookie = bool(cookie_refresh and not body_refresh)
    if using_cookie and not _is_same_origin(request):
        return R403

    refresh_token = body_refresh or cookie_refresh
    if not refresh_token:
        return R401 if using_cookie else R400

    try:
        payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("type") != "refresh":
            resp = R401
            if using_cookie:
                _delete_refresh_cookie(resp)
            return resp

        user_active = await User.objects.filter(
            id=payload["user_id"], is_active=True
        ).aexists()
        if not user_active:
            resp = R401
            if using_cookie:
                _delete_refresh_cookie(resp)
            return resp

        tokens = await rotate_user_session(payload)
        if not tokens:
            resp = R401
            if using_cookie:
                _delete_refresh_cookie(resp)
            return resp

        if using_cookie:
            response = fast_json({"access": tokens["access"]}, status=200)
            _set_refresh_cookie(response, tokens["refresh"])
            return response

        return fast_json(tokens, status=200)

    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        resp = R401
        if using_cookie:
            _delete_refresh_cookie(resp)
        return resp


@csrf_exempt
async def logout_view(request):
    if request.method != "POST":
        return R405

    cookie_refresh = request.COOKIES.get(REFRESH_COOKIE_NAME)
    if cookie_refresh and not _is_same_origin(request):
        return R403

    body_refresh = None
    if request.body:
        try:
            data = orjson.loads(request.body)
            body_refresh = data.get("refresh")
        except orjson.JSONDecodeError:
            pass

    token_to_revoke = body_refresh or cookie_refresh
    if token_to_revoke:
        await revoke_session(token_to_revoke)

    response = fast_json({"status": "ok"}, status=200)
    _delete_refresh_cookie(response)
    return response
