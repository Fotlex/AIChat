<script setup lang="ts">
import { computed, ref } from "vue";
import type { Character } from "@/types";

const props = defineProps<{
  character: Character | null;
  showModeration?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "like", id: number): void;
}>();

const isAnimating = ref(false);

const statusBadge = computed(() => {
  if (
    !props.showModeration &&
    props.character?.moderation_status === "approved"
  ) {
    return null;
  }
  const status = props.character?.moderation_status;
  if (!status || status === "approved") {
    return props.showModeration
      ? { text: "✅ Публичный", cls: "approved" }
      : null;
  }
  if (status === "pending") return { text: "⏳ Модерация", cls: "pending" };
  if (status === "rejected") return { text: "❌ Отклонён", cls: "rejected" };
  return { text: "🔒 Приватный", cls: "private" };
});

function formatLikes(count: number): string {
  if (count >= 1000) return (count / 1000).toFixed(1) + "K";
  return count.toString();
}

function handleLikeClick(e: Event) {
  e.stopPropagation();
  if (!props.character || isAnimating.value) return;
  isAnimating.value = true;
  emit("like", props.character.id);
  setTimeout(() => {
    isAnimating.value = false;
  }, 240);
}
</script>

<template>
  <div v-if="character" class="card" @click="emit('select', character.id)">
    <img
      :src="character.photo || '/default-avatar.png'"
      :alt="character.name"
      class="card-image"
      loading="lazy"
      decoding="async"
    />

    <div class="card-overlay">
      <div class="card-top">
        <div v-if="statusBadge" :class="['status-badge', statusBadge.cls]">
          {{ statusBadge.text }}
        </div>
        <span v-else-if="character.author_name" class="author-pill">
          @{{ character.author_name }}
        </span>

        <button
          class="likes-badge"
          :class="{ 'is-liked': character.is_favorite, animating: isAnimating }"
          @click="handleLikeClick"
          aria-label="Добавить в избранное"
        >
          <i-local-heart class="heart-icon" />
          <span>{{ formatLikes(character.likes_count) }}</span>
        </button>
      </div>

      <div class="card-info">
        <div class="card-name">{{ character.name }}</div>
        <div class="card-desc">{{ character.tagline }}</div>
      </div>
    </div>
  </div>

  <div v-else class="card-placeholder"></div>
</template>

<style scoped>
.card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background-color: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
  contain: layout paint;
}

.card-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.card-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(8, 7, 16, 0.25) 0%,
    rgba(8, 7, 16, 0) 35%,
    rgba(8, 7, 16, 0.92) 100%
  );
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px;
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.author-pill {
  max-width: 55%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  background: rgba(12, 10, 22, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 10px;
  font-weight: 600;
  color: var(--text-secondary);
}

.likes-badge {
  margin-left: auto;
  background: rgba(12, 10, 22, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-pill);
  padding: 5px 9px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  transition: transform 0.18s ease;
}

.heart-icon {
  width: 13px;
  height: 13px;
  fill: transparent;
  stroke: #fff;
  stroke-width: 2px;
}

.likes-badge.is-liked .heart-icon {
  fill: #ff4d6d;
  stroke: #ff4d6d;
}

.likes-badge.animating {
  transform: scale(0.86);
}

.card-name {
  font-weight: 800;
  font-size: 15px;
  line-height: 1.2;
  margin-bottom: 3px;
  color: #fff;
}

.card-desc {
  font-size: 12px;
  color: #d4d4df;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.3;
}

.card-placeholder {
  height: 100%;
  width: 100%;
  visibility: hidden;
  pointer-events: none;
}

.status-badge {
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.status-badge.approved {
  background: rgba(22, 163, 74, 0.85);
}
.status-badge.pending {
  background: rgba(217, 119, 6, 0.88);
}
.status-badge.rejected {
  background: rgba(220, 38, 38, 0.88);
}
.status-badge.private {
  background: rgba(63, 63, 70, 0.88);
}
</style>
