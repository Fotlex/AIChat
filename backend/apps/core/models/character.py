from django.db import models

from .base import TimeStampedMixin


class Character(TimeStampedMixin):
    class GenderChoices(models.TextChoices):
        MALE = "M", "Парень"
        FEMALE = "F", "Девушка"

    class ModerationStatus(models.TextChoices):
        PRIVATE = "private", "🔒 Приватный"
        PENDING = "pending", "⏳ На модерации"
        APPROVED = "approved", "✅ Опубликован"
        REJECTED = "rejected", "❌ Отклонён"

    name = models.CharField("Имя", max_length=128)
    gender = models.CharField(
        "Пол",
        max_length=1,
        choices=GenderChoices.choices,
        default=GenderChoices.FEMALE,
        db_index=True,
    )
    tagline = models.CharField("Теглайн", max_length=255, blank=True)
    user_story = models.TextField("История для пользователя", blank=True)
    avatar = models.ImageField("Аватар", upload_to="characters/", blank=True, null=True)

    system_prompt = models.TextField("Системный промпт")
    greeting_message = models.TextField("Приветствие", blank=True)

    author = models.ForeignKey("User", on_delete=models.SET_NULL, null=True, blank=True)
    is_public = models.BooleanField("Публичный", default=False, db_index=True)
    moderation_status = models.CharField(
        "Статус модерации",
        max_length=16,
        choices=ModerationStatus.choices,
        default=ModerationStatus.PRIVATE,
        db_index=True,
    )
    moderation_comment = models.TextField(
        "Комментарий модератора", blank=True, default=""
    )
    moderated_at = models.DateTimeField("Дата модерации", null=True, blank=True)

    interaction_count = models.PositiveIntegerField("Счетчик взаимодействий", default=0)

    class Meta:
        db_table = "characters"
        verbose_name = "Персонаж"
        verbose_name_plural = "Персонажи"
        indexes = [
            models.Index(fields=["is_public", "-interaction_count", "-id"]),
            models.Index(fields=["is_public", "-created_at", "-id"]),
            models.Index(fields=["author", "-created_at", "-id"]),
            models.Index(fields=["moderation_status", "-created_at"]),
        ]

    def save(self, *args, **kwargs):
        if self.moderation_status == self.ModerationStatus.APPROVED:
            self.is_public = True
        elif (
            self._state.adding
            and self.is_public
            and self.moderation_status == self.ModerationStatus.PRIVATE
        ):
            self.moderation_status = self.ModerationStatus.APPROVED
        else:
            self.is_public = False

        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            kwargs["update_fields"] = list(
                set(update_fields) | {"is_public", "moderation_status"}
            )

        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class FavoriteCharacter(TimeStampedMixin):
    user = models.ForeignKey("User", on_delete=models.CASCADE)
    character = models.ForeignKey("Character", on_delete=models.CASCADE)

    class Meta:
        db_table = "favorite_characters"
        unique_together = ("user", "character")
        indexes = [
            models.Index(fields=["user", "-created_at"]),
        ]