<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import type { Character } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import { formatCompactNumber, parseMessageSegments } from "@/utils/format";

const props = defineProps<{ items: Character[] }>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "chat", id: number): void;
}>();

const MAX = 5;
const EXCERPT = 150;
const GAP = 10;

const trackRef = ref<HTMLElement | null>(null);
const active = ref(0);

const cards = computed(() =>
  props.items.slice(0, MAX).map((c, i) => {
    const raw = (c.greeting_message || c.tagline || "").trim();
    const text =
      raw.length > EXCERPT ? `${raw.slice(0, EXCERPT).trimEnd()}…` : raw;
    return {
      c,
      rank: String(i + 1).padStart(2, "0"),
      segments: parseMessageSegments(text),
    };
  }),
);

function step(): number {
  const first = trackRef.value?.firstElementChild as HTMLElement | null;
  return first ? first.offsetWidth + GAP : 1;
}

let raf = 0;
function onScroll() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    const el = trackRef.value;
    if (!el) return;
    const i = Math.round(el.scrollLeft / step());
    active.value = Math.min(cards.value.length - 1, Math.max(0, i));
  });
}

function go(i: number) {
  trackRef.value?.scrollTo({ left: i * step(), behavior: "smooth" });
}

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf);
});
</script>

<template>
  <section v-if="cards.length" class="stage" aria-label="Сцена дня">
    <header class="stage-head">
      <span class="stage-title eyebrow">
        <AppIcon name="flame" :size="13" :stroke="2.2" />
        Сцена дня
      </span>
      <div v-if="cards.length > 1" class="bars">
        <button
          v-for="(card, i) in cards"
          :key="card.c.id"
          type="button"
          class="bar"
          :class="{ on: i === active }"
          :aria-label="`Персонаж ${i + 1}`"
          @click="go(i)"
        ></button>
      </div>
    </header>

    <div ref="trackRef" class="track no-scrollbar" @scroll.passive="onScroll">
      <article
        v-for="card in cards"
        :key="card.c.id"
        class="scene"
        @click="emit('select', card.c.id)"
      >
        <img
          class="scene-photo"
          :src="card.c.photo || '/default-avatar.png'"
          :alt="card.c.name"
          :loading="card.rank === '01' ? 'eager' : 'lazy'"
          decoding="async"
          draggable="false"
        />
        <div class="scene-shade" aria-hidden="true"></div>

        <span class="rank display" aria-hidden="true">{{ card.rank }}</span>
        <span class="likes">
          <AppIcon name="heart-filled" :size="11" />
          {{ formatCompactNumber(card.c.likes_count) }}
        </span>

        <div class="scene-body">
          <h3 class="scene-name display">{{ card.c.name }}</h3>
          <p v-if="card.segments.length" class="line">
            <template v-for="(seg, i) in card.segments" :key="i">
              <em v-if="seg.type === 'action'">{{ seg.text }}</em>
              <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
              <template v-else>{{ seg.text }}</template>
            </template>
          </p>
          <button
            type="button"
            class="reply"
            @click.stop="emit('chat', card.c.id)"
          >
            <AppIcon name="message" :size="15" />
            Ответить
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.stage {
  margin: 0 0 18px;
}

.stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.stage-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--c-text-2);
}

.stage-title :deep(svg) {
  color: var(--c-accent);
}

.bars {
  display: flex;
  align-items: center;
  gap: 4px;
}

.bar {
  width: 12px;
  height: 4px;
  padding: 0;
  border-radius: 4px;
  background: var(--c-line-strong);
  transition:
    width var(--t-base) var(--ease-out),
    background-color var(--t-base);
}

.bar.on {
  width: 24px;
  background: var(--c-accent);
}

.track {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  margin: 0 -16px;
  padding: 0 16px;
  scroll-padding: 0 16px;
}

.scene {
  position: relative;
  flex: 0 0 min(86%, 420px);
  height: 236px;
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--c-s2);
  scroll-snap-align: start;
  cursor: pointer;
  isolation: isolate;
  contain: layout paint;
  transition: transform var(--t-fast) var(--ease-out);
}

.scene:active {
  transform: scale(0.985);
}

.scene-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 22%;
}

.scene-shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      90deg,
      rgba(8, 8, 6, 0.74) 0%,
      rgba(8, 8, 6, 0.3) 60%,
      rgba(8, 8, 6, 0.08) 100%
    ),
    linear-gradient(0deg, rgba(8, 8, 6, 0.75) 0%, transparent 55%);
}

.rank {
  position: absolute;
  top: 8px;
  left: 14px;
  font-size: 46px;
  line-height: 1;
  color: transparent;
  -webkit-text-stroke: 1px rgba(255, 255, 255, 0.75);
}

.likes {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: var(--r-pill);
  background: rgba(12, 12, 10, 0.55);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.scene-body {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  color: #fff;
}

.scene-name {
  max-width: 100%;
  font-size: 24px;
  line-height: 1.05;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.line {
  max-width: 90%;
  padding: 9px 12px;
  border-radius: 16px 16px 16px 5px;
  background: rgba(12, 12, 10, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-family: var(--chat-font);
  font-size: 13px;
  line-height: 1.42;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line em {
  color: rgba(255, 255, 255, 0.68);
}

.reply {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  background: var(--c-accent);
  color: var(--c-accent-ink);
  font-size: 13px;
  font-weight: 800;
  transition: transform var(--t-fast) var(--ease-out);
}

.reply:active {
  transform: scale(0.94);
}

@media (min-width: 780px) {
  .scene {
    flex-basis: 380px;
    height: 250px;
  }
}
</style>
