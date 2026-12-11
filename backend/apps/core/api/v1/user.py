import orjson
from asgiref.sync import sync_to_async
from config.utils import R204, R400, R404, fast_json
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from apps.core.decorators import jwt_auth
from apps.core.models import (
    Character,
    LLMConfiguration,
    Promocode,
    PromocodeUsage,
    Referral,
    User,
)
from apps.core.services.payment import get_active_discount_usage

DAILY_BONUS_REWARD = 100


@jwt_auth(methods=["GET"])
async def current_user_view(request):
    user = (
        await User.objects.filter(id=request.user_id)
        .values("id", "username", "balance", "last_daily_bonus_at")
        .afirst()
    )
    if not user:
        return fast_json({"error": "User not found"}, status=404)

    today = timezone.now().date()
    can_claim = (
        user["last_daily_bonus_at"] is None or user["last_daily_bonus_at"] < today
    )
    return fast_json(
        {
            "id": user["id"],
            "username": user["username"],
            "balance": user["balance"],
            "can_claim_daily_bonus": can_claim,
        }
    )


@jwt_auth(methods=["POST"])
async def claim_daily_bonus_view(request):
    today = timezone.now().date()

    updated_rows = (
        await User.objects.filter(id=request.user_id)
        .filter(Q(last_daily_bonus_at__lt=today) | Q(last_daily_bonus_at__isnull=True))
        .aupdate(balance=F("balance") + DAILY_BONUS_REWARD, last_daily_bonus_at=today)
    )

    if updated_rows == 0:
        return R400

    return R204


@jwt_auth(methods=["GET"])
async def settings_info_view(request):
    user_data = (
        await User.objects.filter(id=request.user_id)
        .values("username", "balance", "preferred_llm_id")
        .afirst()
    )
    if not user_data:
        return R404

    referrals_count = await Referral.objects.filter(
        referrer_id=request.user_id
    ).acount()
    user_data["referrals_count"] = referrals_count

    active_usage = await get_active_discount_usage(request.user_id)
    user_data["active_discount"] = (
        {
            "code": active_usage.promocode.code,
            "discount_percent": active_usage.promocode.discount_percent,
        }
        if active_usage
        else None
    )

    my_characters = [
        {
            "id": c["id"],
            "name": c["name"],
            "photo": f"/media/{c['avatar']}" if c["avatar"] else None,
            "likes": c["interaction_count"],
            "is_public": c["is_public"],
            "moderation_status": c["moderation_status"],
            "moderation_comment": c["moderation_comment"],
        }
        async for c in Character.objects.filter(author_id=request.user_id)
        .values(
            "id",
            "name",
            "avatar",
            "interaction_count",
            "is_public",
            "moderation_status",
            "moderation_comment",
        )
        .order_by("-created_at")
    ]

    llms = [
        llm
        async for llm in LLMConfiguration.objects.filter(is_active=True).values(
            "id", "name", "cost_per_request", "is_active"
        )
    ]

    return fast_json({"user": user_data, "llms": llms, "my_characters": my_characters})


@jwt_auth(methods=["GET"])
async def user_profile_view(request, user_id):
    if user_id == 0:
        user_data = {"id": 0, "username": "Система"}
        author_id_filter = None
    else:
        user_data = (
            await User.objects.filter(id=user_id).values("id", "username").afirst()
        )
        if not user_data:
            return R404
        author_id_filter = user_id

    author_characters = [
        {
            "id": c["id"],
            "name": c["name"],
            "photo": f"/media/{c['avatar']}" if c["avatar"] else None,
        }
        async for c in Character.objects.filter(
            author_id=author_id_filter, is_public=True
        ).values("id", "name", "avatar")
    ]

    return fast_json({"user": user_data, "characters": author_characters})


@jwt_auth(methods=["POST"])
async def update_profile_view(request):
    try:
        data = orjson.loads(request.body)
        new_username = data.get("username", "").strip()
    except Exception:
        return R400

    if not new_username or len(new_username) < 3:
        return fast_json({"error": "Ник слишком короткий"}, status=400)

    exists = (
        await User.objects.filter(username=new_username)
        .exclude(id=request.user_id)
        .aexists()
    )
    if exists:
        return fast_json({"error": "Этот ник уже занят"}, status=409)

    await User.objects.filter(id=request.user_id).aupdate(username=new_username)
    return fast_json({"status": "ok", "username": new_username})


@jwt_auth(methods=["POST"])
async def update_llm_view(request):
    try:
        data = orjson.loads(request.body)
        llm_id = data.get("llm_id")
    except Exception:
        return R400
    await User.objects.filter(id=request.user_id).aupdate(preferred_llm_id=llm_id)
    return fast_json({"status": "ok"})


def _redeem_promocode_sync(user_id: int, code_text: str) -> tuple[dict, int]:
    now = timezone.now()
    with transaction.atomic():
        User.objects.select_for_update().filter(id=user_id).first()

        promo = (
            Promocode.objects.select_for_update()
            .filter(code__iexact=code_text, is_active=True)
            .first()
        )
        if not promo:
            return {"error": "Промокод не найден"}, 404

        if promo.expires_at and promo.expires_at < now:
            return {"error": "Срок действия истек"}, 400

        if promo.current_uses >= promo.max_uses:
            return {"error": "Промокод больше не действителен"}, 400

        already_used = PromocodeUsage.objects.filter(
            user_id=user_id, promocode_id=promo.id
        ).exists()
        if already_used:
            return {"error": "Вы уже использовали этот код"}, 400

        if promo.reward > 0:
            User.objects.filter(id=user_id).update(balance=F("balance") + promo.reward)

        Promocode.objects.filter(id=promo.id).update(current_uses=F("current_uses") + 1)

        has_discount = promo.discount_percent > 0
        PromocodeUsage.objects.create(
            user_id=user_id,
            promocode_id=promo.id,
            is_discount_used=not has_discount,
            used_at=None if has_discount else now,
        )

        parts = []
        if promo.reward > 0:
            parts.append(f"Начислено {promo.reward} монет")
        if has_discount:
            parts.append(f"Активирована скидка {promo.discount_percent}% в магазине")

        message = "! ".join(parts) + "!" if parts else "Промокод активирован!"
        return {
            "message": message,
            "reward": promo.reward,
            "discount_percent": promo.discount_percent,
            "code": promo.code,
        }, 200


redeem_promocode_in_db = sync_to_async(_redeem_promocode_sync)


@jwt_auth(methods=["POST"])
async def redeem_promocode_view(request):
    try:
        data = orjson.loads(request.body)
        code_text = data.get("code", "").strip()
    except Exception:
        return R400

    if not code_text:
        return fast_json({"error": "Введите промокод"}, status=400)

    payload, status_code = await redeem_promocode_in_db(request.user_id, code_text)
    return fast_json(payload, status=status_code)
