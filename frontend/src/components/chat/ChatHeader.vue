<script setup lang="ts">
import type { Character } from "@/types";
import BackButton from "@/components/BackButton.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";

defineProps<{
  character: Character | null;
  balance: number;
  typing: boolean;
  modelName: string | null;
}>();

const emit = defineEmits<{
  (e: "back"): void;
  (e: "photo"): void;
  (e: "profile"): void;
  (e: "wallet"): void;
  (e: "style"): void;
}>();
</script>

<template>
  <header class="chat-head">
    <div class="inner">
      <BackButton @click="emit('back')" />

      <button
        v-if="character"
        type="button"
        class="ava"
        aria-label="Открыть фото"
        @click="emit('photo')"
      >
        <img
          :src="character.photo || '/default-avatar.png'"
          :alt="character.name"
          decoding="async"
        />
        <span v-if="typing" class="live" aria-hidden="true"></span>
      </button>

      <button type="button" class="who" @click="emit('profile')">
        <span class="name display">{{ character?.name ?? "…" }}</span>
        <span class="status" :class="{ typing }">
          <template v-if="typing">
            <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
            печатает
          </template>
          <template v-else>
            {{ modelName ? `модель · ${modelName}` : "профиль персонажа" }}
          </template>
        </span>
      </button>

      <CurrencyBadge
        :amount="balance"
        compact
        interactive
        @click="emit('wallet')"
      />
      <button
        type="button"
        class="icon-btn sm"
        aria-label="Вид диалога"
        @click="emit('style')"
      >
        <AppIcon name="type" :size="16" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.chat-head {
  position: relative;
  z-index: var(--z-header);
  flex-shrink: 0;
  padding-top: var(--safe-top);
  background: var(--c-bg);
  border-bottom: 1px solid var(--c-line);
}

.inner {
  height: var(--header-h);
  max-width: var(--reading-max);
  margin: 0 auto;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ava {
  position: relative;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  cursor: zoom-in;
}

.ava img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  background: var(--c-s2);
}

.live {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--c-accent);
  box-shadow: 0 0 0 2px var(--c-bg);
}

.who {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  line-height: 1.15;
}

.name {
  max-width: 100%;
  font-size: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status {
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status.typing {
  color: var(--c-accent);
}

.dots {
  display: inline-flex;
  gap: 2px;
}

.dots i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  animation: blink-dot 1s infinite ease-in-out;
}
.dots i:nth-child(2) {
  animation-delay: 0.15s;
}
.dots i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes blink-dot {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}
</style>
