<script setup lang="ts">
import { computed, ref } from "vue";
import type { Character } from "@/types";
import AppIcon, { type IconName } from "@/components/ui/AppIcon.vue";
import { formatCompactNumber } from "@/utils/format";

const props = defineProps<{
  character: Character | null;
  showModeration?: boolean;
  canEdit?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "like", id: number): void;
  (e: "edit", id: number): void;
}>();

const isAnimating = ref(false);

const statusBadge = computed<{
  text: string;
  cls: string;
  icon: IconName;
} | null>(() => {
  const status = props.character?.moderation_status;
  if (!props.showModeration && (!status || status === "approved")) {
    return null;
  }
  if (!status || status === "approved") {
    return props.showModeration
      ? { text: "Публичный", cls: "approved", icon: "check" }
      : null;
  }
  if (status === "pending") {
    return { text: "Модерация", cls: "pending", icon: "clock" };
  }
  if (status === "rejected") {
    return { text: "Отклонён", cls: "rejected", icon: "x-circle" };
  }
  return { text: "Приватный", cls: "private", icon: "lock" };
});

function handleLikeClick(e: Event) {
  e.stopPropagation();
  if (!props.character || isAnimating.value) return;
  isAnimating.value = true;
  emit("like", props.character.id);
  setTimeout(() => {
    isAnimating.value = false;
  }, 220);
}

function handleEditClick(e: Event) {
  e.stopPropagation();
  if (!props.character) return;
  emit("edit", props.character.id);
}
</script>

<template>
  <article v-if="character" class="card" @click="emit('select', character.id)">
    <div class="media-box">
      <img
        :src="character.photo || '/default-avatar.png'"
        :alt="character.name"
        class="card-image"
        loading="lazy"
        decoding="async"
      />
      <div class="media-scrim"></div>

      <div class="card-top">
        <span v-if="statusBadge" :class="['status-badge', statusBadge.cls]">
          <AppIcon :name="statusBadge.icon" :size="11" />
          <span>{{ statusBadge.text }}</span>
        </span>
        <span v-else-if="character.author_name" class="author-pill">
          @{{ character.author_name }}
        </span>

        <div class="top-right-actions">
          <button
            v-if="canEdit"
            type="button"
            class="icon-pill edit-pill"
            aria-label="Редактировать персонажа"
            @click="handleEditClick"
          >
            <AppIcon name="edit" :size="12" />
          </button>

          <button
            type="button"
            class="icon-pill likes-badge"
            :class="{
              'is-liked': character.is_favorite,
              animating: isAnimating,
            }"
            aria-label="Добавить в избранное"
            @click="handleLikeClick"
          >
            <AppIcon
              :name="character.is_favorite ? 'heart-filled' : 'heart'"
              :size="12"
              class="heart-icon"
            />
            <span>{{ formatCompactNumber(character.likes_count) }}</span>
          </button>
        </div>
      </div>

      <div class="card-bottom">
        <h3 class="card-name">{{ character.name }}</h3>
        <p class="card-desc">{{ character.tagline }}</p>
      </div>
    </div>
  </article>

  <div v-else class="card-placeholder"></div>
</template>

<style scoped>
.card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-card);
  cursor: pointer;
  contain: layout paint;
  transition:
    transform 0.14s ease,
    border-color 0.16s ease;
}

.card:hover {
  border-color: var(--border-strong);
}

.card:active {
  transform: scale(0.98);
}

.media-box {
  position: relative;
  width: 100%;
  height: 100%;
}

.card-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.media-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(10, 11, 15, 0.32) 0%,
    rgba(10, 11, 15, 0) 36%,
    rgba(10, 11, 15, 0.52) 68%,
    rgba(10, 11, 15, 0.94) 100%
  );
  pointer-events: none;
}

.card-top {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.author-pill {
  max-width: 50%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  background: rgba(10, 11, 15, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 10px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.86);
}

.top-right-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 5px;
}

.icon-pill {
  background: rgba(10, 11, 15, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-pill);
  padding: 4px 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  transition: transform 0.16s ease;
}

.edit-pill {
  padding: 5px;
}

.likes-badge.is-liked .heart-icon {
  color: #fb5678;
}

.likes-badge.animating {
  transform: scale(0.86);
}

.card-bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 10px 11px 11px;
}

.card-name {
  font-weight: 800;
  font-size: 15px;
  line-height: 1.2;
  margin-bottom: 3px;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-desc {
  font-size: 11.5px;
  color: rgba(232, 234, 242, 0.86);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.32;
}

.card-placeholder {
  height: 100%;
  width: 100%;
  visibility: hidden;
  pointer-events: none;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.status-badge.approved {
  background: rgba(22, 163, 74, 0.88);
}
.status-badge.pending {
  background: rgba(217, 119, 6, 0.9);
}
.status-badge.rejected {
  background: rgba(220, 38, 38, 0.9);
}
.status-badge.private {
  background: rgba(55, 65, 81, 0.9);
}
</style>
