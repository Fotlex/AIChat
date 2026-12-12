<script setup lang="ts">
import { onBeforeUnmount, watch } from "vue";
import AppIcon from "./AppIcon.vue";

const props = defineProps<{
  open: boolean;
  src: string;
  alt?: string;
  caption?: string;
}>();

const emit = defineEmits<{ (e: "close"): void }>();

const onKey = (e: KeyboardEvent) => {
  if (e.key === "Escape") emit("close");
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) window.addEventListener("keydown", onKey);
    else window.removeEventListener("keydown", onKey);
  },
  { immediate: true },
);

onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <teleport to="body">
    <transition name="lb">
      <div
        v-if="open"
        class="lb"
        role="dialog"
        aria-modal="true"
        :aria-label="alt || 'Фото'"
        @click="emit('close')"
      >
        <button
          type="button"
          class="icon-btn glass lb-close"
          aria-label="Закрыть"
          @click.stop="emit('close')"
        >
          <AppIcon name="close" :size="20" />
        </button>

        <figure class="lb-frame">
          <img :src="src" :alt="alt || ''" class="lb-img" decoding="async" />
          <figcaption v-if="caption" class="lb-cap display">
            {{ caption }}
          </figcaption>
        </figure>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.lb {
  position: fixed;
  inset: 0;
  z-index: var(--z-lightbox);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--safe-top) + 64px) 16px calc(var(--safe-bottom) + 24px);
  background: rgba(6, 6, 5, 0.94);
  cursor: zoom-out;
}

.lb-close {
  position: fixed;
  top: calc(var(--safe-top) + 12px);
  right: 16px;
}

.lb-frame {
  max-width: 620px;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.lb-img {
  max-width: 100%;
  max-height: calc(var(--app-h) - var(--safe-top) - var(--safe-bottom) - 150px);
  border-radius: var(--r-xl);
  object-fit: contain;
}

.lb-cap {
  font-size: 22px;
  color: #fff;
  text-align: center;
}

.lb-enter-active,
.lb-leave-active {
  transition: opacity var(--t-base) ease;
}

.lb-enter-active .lb-img,
.lb-leave-active .lb-img {
  transition: transform var(--t-slow) var(--ease-out);
}

.lb-enter-from,
.lb-leave-to {
  opacity: 0;
}

.lb-enter-from .lb-img,
.lb-leave-to .lb-img {
  transform: scale(0.94);
}
</style>
