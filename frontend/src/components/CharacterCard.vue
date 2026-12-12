<script setup lang="ts">
import { computed } from "vue";
import type { Character, ModerationStatus } from "@/types";
import AppIcon, { type IconName } from "@/components/ui/AppIcon.vue";
import { formatCompactNumber } from "@/utils/format";

const props = defineProps<{
  character: Character;
  showModeration?: boolean;
  canEdit?: boolean;
  eager?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "like", id: number): void;
  (e: "edit", id: number): void;
}>();

const STATUS: Record<
  ModerationStatus,
  { text: string; cls: string; icon: IconName }
> = {
  approved: { text: "В каталоге", cls: "ok", icon: "globe" },
  pending: { text: "На проверке", cls: "warn", icon: "clock" },
  rejected: { text: "Отклонён", cls: "bad", icon: "x-circle" },
  private: { text: "Приватный", cls: "mute", icon: "lock" },
};

const status = computed(() =>
  props.showModeration
    ? STATUS[props.character.moderation_status ?? "approved"]
    : null,
);
</script>

<template>
  <article class="card" @click="emit('select', character.id)">
    <img
      class="photo"
      :src="character.photo || '/default-avatar.png'"
      :alt="character.name"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      draggable="false"
    />
    <div class="shade" aria-hidden="true"></div>

    <div class="top">
      <span v-if="status" class="tag" :class="status.cls">
        <AppIcon :name="status.icon" :size="11" :stroke="2.2" />
        {{ status.text }}
      </span>
      <span v-else-if="character.chat_id" class="tag mute">
        <AppIcon name="message" :size="11" :stroke="2.2" />
        Ваш диалог
      </span>

      <div class="top-actions">
        <button
          v-if="canEdit"
          type="button"
          class="round"
          aria-label="Редактировать"
          @click.stop="emit('edit', character.id)"
        >
          <AppIcon name="edit" :size="14" />
        </button>
        <button
          type="button"
          class="round like"
          :class="{ 'is-on': character.is_favorite }"
          :aria-pressed="character.is_favorite"
          aria-label="В избранное"
          @click.stop="emit('like', character.id)"
        >
          <AppIcon
            :name="character.is_favorite ? 'heart-filled' : 'heart'"
            :size="15"
          />
        </button>
      </div>
    </div>

    <div class="bottom">
      <h3 class="name display">{{ character.name }}</h3>
      <p class="tagline">{{ character.tagline }}</p>
      <div class="meta">
        <span class="likes">
          <AppIcon name="heart-filled" :size="11" />
          {{ formatCompactNumber(character.likes_count) }}
        </span>
        <span v-if="character.author_name" class="author">
          @{{ character.author_name }}
        </span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: var(--r-lg);
  overflow: hidden;
  background: var(--c-s2);
  cursor: pointer;
  isolation: isolate;
  contain: layout paint;
  transition: transform var(--t-fast) var(--ease-out);
}

.card:active {
  transform: scale(0.975);
}

.photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s var(--ease-out);
}

@media (hover: hover) {
  .card:hover .photo {
    transform: scale(1.04);
  }
}

.shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgba(8, 8, 6, 0.3) 0%,
    rgba(8, 8, 6, 0) 26%,
    rgba(8, 8, 6, 0) 46%,
    rgba(8, 8, 6, 0.9) 100%
  );
}

.top {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 62%;
  height: 22px;
  padding: 0 8px;
  border-radius: var(--r-pill);
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
}

.tag.ok {
  background: rgba(22, 128, 61, 0.88);
}
.tag.warn {
  background: rgba(180, 110, 8, 0.9);
}
.tag.bad {
  background: rgba(190, 38, 38, 0.9);
}
.tag.mute {
  background: rgba(12, 12, 10, 0.6);
}

.top-actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.round {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(12, 12, 10, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #fff;
}

.like.is-on {
  color: var(--c-like);
}

.like.is-on :deep(svg) {
  animation: pop 0.34s var(--ease-spring);
}

.bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0 12px 12px;
  color: #fff;
}

.name {
  font-size: 19px;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tagline {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.35;
  color: rgba(240, 240, 232, 0.82);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.meta {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 600;
  color: rgba(240, 240, 232, 0.66);
  min-width: 0;
}

.likes {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
}

.author {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
