from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator
from django.db import models

from .base import TimeStampedMixin


class Promocode(TimeStampedMixin):
    code = models.CharField("Промокод", max_length=32, unique=True)
    reward = models.PositiveIntegerField("Награда (монеты)", default=0)
    discount_percent = models.PositiveSmallIntegerField(
        "Скидка в магазине (%)",
        default=0,
        validators=[MaxValueValidator(99)],
        help_text="От 0 до 99%. Действует на 1 покупку в магазине (ЮKassa и Telegram Stars).",
    )
    is_active = models.BooleanField("Активен", default=True)
    max_uses = models.PositiveIntegerField("Макс. использований", default=1)
    current_uses = models.PositiveIntegerField("Использовано", default=0)
    expires_at = models.DateTimeField("Истекает", null=True, blank=True)

    class Meta:
        db_table = "promocodes"
        verbose_name = "Промокод"
        verbose_name_plural = "Промокоды"

    def clean(self):
        super().clean()
        if self.discount_percent > 99:
            raise ValidationError(
                {"discount_percent": "Скидка не может превышать 99%."}
            )
        if self.reward == 0 and self.discount_percent == 0:
            raise ValidationError(
                "Укажите награду монетами и/или процент скидки в магазине."
            )

    def __str__(self):
        return self.code


class PromocodeUsage(TimeStampedMixin):
    user = models.ForeignKey("User", on_delete=models.CASCADE)
    promocode = models.ForeignKey(Promocode, on_delete=models.CASCADE)
    is_discount_used = models.BooleanField("Скидка использована", default=False)
    used_at = models.DateTimeField(
        "Дата использования скидки", null=True, blank=True
    )

    class Meta:
        unique_together = ("user", "promocode")
        verbose_name = "Использование промокода"
        verbose_name_plural = "Использования промокодов"

    def __str__(self):
        return f"{self.user} — {self.promocode.code}"