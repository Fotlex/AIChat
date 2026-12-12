<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import AppIcon from "./AppIcon.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    subtitle?: string;
    maxWidth?: number;
  }>(),
  { maxWidth: 460 },
);

const emit = defineEmits<{ (e: "close"): void }>();

const dragY = ref(0);
let startY = 0;
let dragging = false;

const onKey = (e: KeyboardEvent) => {
  if (e.key === "Escape") emit("close");
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      dragY.value = 0;
      window.addEventListener("keydown", onKey);
    } else {
      window.removeEventListener("keydown", onKey);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

function onPointerDown(e: PointerEvent) {
  dragging = true;
  startY = e.clientY;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return;
  dragY.value = Math.max(0, e.clientY - startY);
}

function onPointerUp() {
  if (!dragging) return;
  dragging = false;
  if (dragY.value > 90) emit("close");
  else dragY.value = 0;
}
</script>

<template>
  <teleport to="body">
    <transition name="sheet">
      <div v-if="open" class="sheet-backdrop" @click.self="emit('close')">
        <section
          class="sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          :class="{ dragging: dragY > 0 }"
          :style="{
            maxWidth: `${maxWidth}px`,
            transform: dragY ? `translate3d(0, ${dragY}px, 0)` : undefined,
          }"
        >
          <div
            class="grab"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >
            <span></span>
          </div>

          <header v-if="title" class="sheet-head">
            <div class="head-text">
              <h2 class="display">{{ title }}</h2>
              <p v-if="subtitle">{{ subtitle }}</p>
            </div>
            <button
              type="button"
              class="icon-btn sm"
              aria-label="Закрыть"
              @click="emit('close')"
            >
              <AppIcon name="close" :size="16" />
            </button>
          </header>

          <div class="sheet-body scroll-y">
            <slot />
          </div>

          <footer v-if="$slots.footer" class="sheet-foot">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-sheet);
  background: var(--c-overlay);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet {
  width: 100%;
  max-height: calc(var(--app-h) - var(--safe-top) - 40px);
  display: flex;
  flex-direction: column;
  background: var(--c-s1);
  border: 1px solid var(--c-line-strong);
  border-bottom: 0;
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  box-shadow: var(--shadow-2);
  padding-bottom: var(--safe-bottom);
  transition: transform var(--t-slow) var(--ease-out);
  will-change: transform;
}

.sheet.dragging {
  transition: none;
}

.grab {
  flex-shrink: 0;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
  cursor: grab;
}

.grab span {
  width: 38px;
  height: 4px;
  border-radius: 4px;
  background: var(--c-line-strong);
}

.sheet-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 18px 12px;
}

.head-text h2 {
  font-size: 21px;
  line-height: 1.15;
}

.head-text p {
  margin-top: 3px;
  font-size: 13px;
  color: var(--c-text-2);
}

.sheet-body {
  flex: 1;
  min-height: 0;
  padding: 0 18px 18px;
}

.sheet-foot {
  flex-shrink: 0;
  padding: 10px 18px 14px;
  border-top: 1px solid var(--c-line);
}

@media (min-width: 640px) {
  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }
  .sheet {
    border-bottom: 1px solid var(--c-line-strong);
    border-radius: var(--r-xl);
    padding-bottom: 0;
  }
  .grab {
    display: none;
  }
  .sheet-head {
    padding-top: 18px;
  }
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity var(--t-base) ease;
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .sheet,
.sheet-leave-to .sheet {
  transform: translate3d(0, 40px, 0);
}
</style>
