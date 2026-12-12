<script setup lang="ts">
import type { Character, LlmModel } from "@/types";
import BackButton from "@/components/BackButton.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

defineProps<{
  character: Character | null;
  balance: number;
  activeModel: LlmModel | null;
}>();

const emit = defineEmits<{
  (e: "back"): void;
  (e: "open-photo"): void;
  (e: "open-profile"): void;
  (e: "open-models"): void;
  (e: "open-store"): void;
}>();
</script>

<template>
  <header class="chat-header">
    <div class="chat-header-inner">
      <div class="left-group">
        <BackButton @click="emit('back')" />

        <div v-if="character" class="character-bar">
          <button
            type="button"
            class="avatar-btn"
            aria-label="Открыть фото персонажа"
            @click="emit('open-photo')"
          >
            <img
              :src="character.photo || '/default-avatar.png'"
              :alt="character.name"
              class="header-avatar"
            />
          </button>

          <button type="button" class="name-btn" @click="emit('open-profile')">
            <span class="character-name">{{ character.name }}</span>
            <span class="character-sub">профиль →</span>
          </button>
        </div>
      </div>

      <div class="right-group">
        <button
          type="button"
          class="model-pill"
          aria-label="Выбрать модель ИИ"
          @click="emit('open-models')"
        >
          <AppIcon name="cpu" :size="13" class="model-ico" />
          <span class="model-name">{{ activeModel?.name || "Модель" }}</span>
          <template v-if="activeModel">
            <span class="dot">·</span>
            <span class="model-cost">{{ activeModel.cost_per_request }}</span>
            <CurrencyMark :size="11" />
          </template>
          <AppIcon name="chevron-down" :size="12" />
        </button>

        <CurrencyBadge
          :amount="balance"
          compact
          interactive
          @click="emit('open-store')"
        />
      </div>
    </div>
  </header>
</template>

<style scoped>
.chat-header {
  position: relative;
  z-index: 40;
  flex-shrink: 0;
  padding-top: env(safe-area-inset-top);
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border-subtle);
}

.chat-header-inner {
  height: var(--header-height);
  padding: 0 12px;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.left-group {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.character-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.avatar-btn {
  border: none;
  padding: 0;
  background: transparent;
  border-radius: 12px;
  cursor: zoom-in;
  flex-shrink: 0;
  transition: transform 0.12s ease;
}

.avatar-btn:active {
  transform: scale(0.92);
}

.header-avatar {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid var(--border-strong);
  display: block;
}

.name-btn {
  background: transparent;
  border: none;
  padding: 0;
  text-align: left;
  min-width: 0;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.character-name {
  font-size: 14px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.15;
}

.character-sub {
  font-size: 10.5px;
  color: var(--text-muted);
  font-weight: 600;
}

.right-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.model-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  max-width: 146px;
}

.model-ico {
  color: var(--accent-primary);
}

.model-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dot {
  opacity: 0.5;
}

.model-cost {
  font-weight: 800;
}
</style>
