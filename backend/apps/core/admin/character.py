from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html

from ..models import Character


class CharacterAdmin(admin.ModelAdmin):
    list_display = (
        "display_avatar",
        "name",
        "author",
        "moderation_badge",
        "is_public",
        "interaction_count",
        "created_at",
    )
    list_select_related = ("author",)
    search_fields = ("name", "tagline", "author__username", "author__id")
    list_filter = ("moderation_status", "is_public", "gender", "created_at")
    ordering = ("-created_at",)
    readonly_fields = (
        "is_public",
        "interaction_count",
        "moderated_at",
        "created_at",
        "updated_at",
    )
    raw_id_fields = ("author",)
    actions = ("approve_characters", "reject_characters")

    fieldsets = (
        (
            "Основная информация",
            {
                "fields": (
                    "name",
                    "gender",
                    "avatar",
                    "tagline",
                    "user_story",
                    "author",
                )
            },
        ),
        (
            "Промпт и приветствие",
            {"fields": ("system_prompt", "greeting_message")},
        ),
        (
            "Модерация",
            {
                "fields": (
                    "moderation_status",
                    "moderation_comment",
                    "is_public",
                    "moderated_at",
                )
            },
        ),
        (
            "Статистика",
            {"fields": ("interaction_count", "created_at", "updated_at")},
        ),
    )

    @admin.display(description="Аватар")
    def display_avatar(self, obj):
        if obj.avatar:
            return format_html(
                '<img src="{}" width="40" height="40" style="border-radius:50%; object-fit:cover;" />',
                obj.avatar.url,
            )
        return "—"

    @admin.display(description="Модерация", ordering="moderation_status")
    def moderation_badge(self, obj):
        colors = {
            Character.ModerationStatus.PRIVATE: ("#6b7280", "🔒 Приватный"),
            Character.ModerationStatus.PENDING: ("#d97706", "⏳ На модерации"),
            Character.ModerationStatus.APPROVED: ("#16a34a", "✅ Опубликован"),
            Character.ModerationStatus.REJECTED: ("#dc2626", "❌ Отклонён"),
        }
        color, label = colors.get(obj.moderation_status, ("#6b7280", obj.moderation_status))
        return format_html(
            '<span style="color:#fff; background:{}; padding:3px 8px; border-radius:6px; font-weight:600; white-space:nowrap;">{}</span>',
            color,
            label,
        )

    def save_model(self, request, obj, form, change):
        if not change or "moderation_status" in form.changed_data:
            if obj.moderation_status in (
                Character.ModerationStatus.APPROVED,
                Character.ModerationStatus.REJECTED,
            ):
                obj.moderated_at = timezone.now()
        super().save_model(request, obj, form, change)

    @admin.action(description="✅ Одобрить и опубликовать выбранных персонажей")
    def approve_characters(self, request, queryset):
        updated = queryset.update(
            moderation_status=Character.ModerationStatus.APPROVED,
            is_public=True,
            moderated_at=timezone.now(),
        )
        self.message_user(request, f"Одобрено и опубликовано персонажей: {updated}")

    @admin.action(description="❌ Отклонить публикацию выбранных персонажей")
    def reject_characters(self, request, queryset):
        updated = queryset.update(
            moderation_status=Character.ModerationStatus.REJECTED,
            is_public=False,
            moderated_at=timezone.now(),
        )
        self.message_user(request, f"Отклонено персонажей: {updated}")