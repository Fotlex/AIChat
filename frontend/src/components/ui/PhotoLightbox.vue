<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import AppIcon from "./AppIcon.vue";

defineProps<{
  open: boolean;
  src: string;
  alt?: string;
  caption?: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === "Escape") emit("close");
};

onMounted(() => window.addEventListener("keydown", onKeyDown));
onUnmounted(() => window.removeEventListener("keydown", onKeyDown));
</script>

<template>
  <teleport to="body">
    <transition name="lightbox">
      <div
        v-if="open"
        class="lightbox-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="alt || 'Изображение персонажа'"
        @click.self="emit('close')"
      >
        <button
          type="button"
          class="lightbox-close"
          aria-label="Закрыть фото"
          @click="emit('close')"
        >
          <AppIcon name="close" :size="20" />
        </button>

        <div class="lightbox-frame" @click.self="emit('close')">
          <img :src="src" :alt="alt || ''" class="lightbox-img" />
          <div v-if="caption" class="lightbox-caption">{{ caption }}</div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(6, 7, 10, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(18px + env(safe-area-inset-top)) 16px
    calc(18px + env(safe-area-inset-bottom));
}

.lightbox-close {
  position: fixed;
  top: calc(14px + env(safe-area-inset-top));
  right: 16px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(20, 22, 28, 0.85);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
}

.lightbox-frame {
  max-width: 560px;
  max-height: 85vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.lightbox-img {
  max-width: 100%;
  max-height: 76vh;
  border-radius: var(--radius-xl);
  object-fit: contain;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.65);
}

.lightbox-caption {
  color: rgba(255, 255, 255, 0.88);
  font-size: 14px;
  font-weight: 700;
  text-align: center;
}

.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 0.18s ease;
}
.lightbox-enter-active .lightbox-img,
.lightbox-leave-active .lightbox-img {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}
.lightbox-enter-from .lightbox-img,
.lightbox-leave-to .lightbox-img {
  transform: scale(0.92);
}
</style>
