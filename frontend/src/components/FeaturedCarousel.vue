<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from "vue";
import type { Character } from "@/types";

const props = defineProps<{
  items: Character[];
}>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "chat", id: number): void;
}>();

const currentIndex = ref(0);
let timerId: ReturnType<typeof setInterval> | null = null;
let touchStartX = 0;
let touchStartY = 0;
let isDragging = false;

const next = () => {
  if (props.items.length <= 1) return;
  currentIndex.value = (currentIndex.value + 1) % props.items.length;
};

const prev = () => {
  if (props.items.length <= 1) return;
  currentIndex.value =
    (currentIndex.value - 1 + props.items.length) % props.items.length;
};

const stopAuto = () => {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
};

const startAuto = () => {
  stopAuto();
  if (props.items.length <= 1 || document.hidden) return;
  timerId = setInterval(next, 5000);
};

const onVisibilityChange = () => {
  if (document.hidden) stopAuto();
  else startAuto();
};

const onTouchStart = (e: TouchEvent) => {
  if (!e.touches[0]) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  isDragging = true;
  stopAuto();
};

const onTouchEnd = (e: TouchEvent) => {
  if (!isDragging || !e.changedTouches[0]) return;
  isDragging = false;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) next();
    else prev();
  }
  startAuto();
};

watch(
  () => props.items,
  () => {
    currentIndex.value = 0;
    startAuto();
  },
);

onMounted(() => {
  startAuto();
  document.addEventListener("visibilitychange", onVisibilityChange);
});

onUnmounted(() => {
  stopAuto();
  document.removeEventListener("visibilitychange", onVisibilityChange);
});
</script>

<template>
  <section
    v-if="items.length > 0"
    class="carousel-wrapper"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
  >
    <div
      class="carousel-track"
      :style="{ transform: `translate3d(-${currentIndex * 100}%, 0, 0)` }"
    >
      <div
        v-for="item in items"
        :key="item.id"
        class="featured-slide"
        @click="emit('select', item.id)"
      >
        <img
          :src="item.photo || '/default-avatar.png'"
          :alt="item.name"
          class="featured-bg"
          loading="eager"
          decoding="async"
        />
        <div class="featured-overlay">
          <span class="featured-badge">✨ Рекомендация дня</span>
          <h2 class="featured-title">{{ item.name }}</h2>
          <p class="featured-desc">{{ item.tagline }}</p>
          <button class="featured-btn" @click.stop="emit('chat', item.id)">
            Открыть чат →
          </button>
        </div>
      </div>
    </div>

    <div v-if="items.length > 1" class="carousel-dots">
      <button
        v-for="(item, idx) in items"
        :key="item.id"
        type="button"
        class="dot"
        :class="{ active: idx === currentIndex }"
        :aria-label="`Слайд ${idx + 1}`"
        @click.stop="
          currentIndex = idx;
          startAuto();
        "
      ></button>
    </div>
  </section>
</template>

<style scoped>
.carousel-wrapper {
  position: relative;
  height: 184px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  margin-bottom: 14px;
  border: 1px solid var(--border-strong);
  background: var(--bg-surface-elevated);
  contain: layout paint;
}

.carousel-track {
  display: flex;
  height: 100%;
  width: 100%;
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.featured-slide {
  position: relative;
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.featured-bg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.featured-overlay {
  position: absolute;
  inset: 0;
  padding: 14px 14px 24px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  background: linear-gradient(
    90deg,
    rgba(11, 10, 20, 0.92) 0%,
    rgba(11, 10, 20, 0.65) 55%,
    rgba(11, 10, 20, 0.15) 100%
  );
}

.featured-badge {
  align-self: flex-start;
  margin-bottom: 6px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  background: rgba(139, 92, 246, 0.25);
  border: 1px solid rgba(139, 92, 246, 0.45);
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: #ddd6fe;
}

.featured-title {
  font-size: 20px;
  font-weight: 900;
  line-height: 1.15;
  margin-bottom: 4px;
  color: #fff;
}

.featured-desc {
  font-size: 12px;
  color: var(--text-secondary);
  max-width: 78%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 10px;
}

.featured-btn {
  align-self: flex-start;
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-gradient);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.carousel-dots {
  position: absolute;
  left: 14px;
  bottom: 9px;
  display: flex;
  gap: 6px;
  z-index: 4;
}

.dot {
  width: 18px;
  height: 3px;
  border-radius: 999px;
  border: none;
  background: rgba(255, 255, 255, 0.28);
  padding: 0;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    width 0.2s ease;
}

.dot.active {
  width: 28px;
  background: var(--accent-primary);
}
</style>
