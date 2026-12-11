import uuid

from django.db import models

from .base import TimeStampedMixin


class UserSession(TimeStampedMixin):
    class ClientType(models.TextChoices):
        WEB = "web", "Web"
        TELEGRAM_WEBAPP = "telegram_webapp", "Telegram WebApp"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        "User", on_delete=models.CASCADE, related_name="sessions"
    )
    client_type = models.CharField(
        "Тип клиента",
        max_length=32,
        choices=ClientType.choices,
        default=ClientType.WEB,
    )
    refresh_jti = models.UUIDField(default=uuid.uuid4)
    expires_at = models.DateTimeField(db_index=True)
    is_revoked = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "user_sessions"
        indexes = [
            models.Index(fields=["user", "is_revoked"]),
        ]


class WebLoginCode(TimeStampedMixin):
    user = models.ForeignKey(
        "User", on_delete=models.CASCADE, related_name="web_login_codes"
    )
    code_hash = models.CharField(max_length=64, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    is_used = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "web_login_codes"
        indexes = [
            models.Index(fields=["code_hash", "is_used", "expires_at"]),
        ]


class RateLimitEntry(models.Model):
    key = models.CharField(max_length=128, primary_key=True)
    count = models.PositiveIntegerField(default=0)
    window_start = models.DateTimeField()

    class Meta:
        db_table = "rate_limit_entries"