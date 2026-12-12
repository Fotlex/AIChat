<script setup lang="ts">
import type { Character } from "@/types";
import BackButton from "@/components/BackButton.vue";

defineProps<{
  character: Character | null;
  balance: number;
}>();

const emit = defineEmits<{
  (e: "back"): void;
}>();
</script>

<template>
  <header class="chat-header">
    <div class="chat-header-content">
      <BackButton class="header-back" @click="emit('back')" />

      <div v-if="character" class="character-info">
        <img
          :src="character.photo || '/default-avatar.png'"
          :alt="character.name"
          class="header-avatar"
        />
        <span class="character-name">{{ character.name }}</span>
      </div>

      <div class="user-balance">
        <i-local-crystal class="balance-icon" />
        <span>{{ balance }}</span>
      </div>
    </div>
  </header>
</template>

<style scoped>
.chat-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: calc(var(--header-height) + env(safe-area-inset-top));
  padding-top: env(safe-area-inset-top);
  background-color: var(--bg-chrome);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-subtle);
  z-index: 100;
  color: var(--text-primary);
}

.chat-header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: var(--header-height);
  padding: 0 16px;
  position: relative;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
}

.header-back {
  position: relative;
  z-index: 5;
}

.character-info {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  max-width: 52%;
}

.header-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--border-strong);
}

.character-name {
  font-size: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-balance {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  font-size: 14px;
  font-weight: 700;
  margin-left: auto;
  z-index: 5;
}

.balance-icon {
  width: 16px;
  height: 16px;
  color: var(--crystal);
}
</style>
