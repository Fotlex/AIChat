<script setup lang="ts">
import { ref } from "vue";
import type { Character } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import { formatCompactNumber } from "@/utils/format";

defineProps<{
  items: Character[];
}>();

const emit = defineEmits<{
  (e: "select", id: number): void;
  (e: "chat", id: number): void;
}>();

const deckRef = ref<HTMLElement | null>(null);

const scrollDeck = (dir: -1 | 1) => {
  if (!deckRef.value) return;
  deckRef.value.scrollBy({ left: dir * 280, behavior: "smooth" });
};
</script>

<template>
  <section v-if="items.length > 0" class="spotlight-section">
    <div class="section-head">
      <div class="section-label">
        <AppIcon name="sparkles" :size="14" class="spark" />
        <span>В фокусе</span>
      </div>
      <div v-if="items.length > 1" class="desktop-arrows">
        <button
          type="button"
          class="arrow-btn"
          aria-label="Предыдущие"
          @click="scrollDeck(-1)"
        >
          <AppIcon name="back" :size="15" />
        </button>
        <button
          type="button"
          class="arrow-btn"
          aria-label="Следующие"
          @click="scrollDeck(1)"
        >
          <AppIcon name="chevron-right" :size="15" />
        </button>
      </div>
    </div>

    <div ref="deckRef" class="spotlight-track">
      <article
        v-for="item in items"
        :key="item.id"
        class="spotlight-card"
        @click="emit('select', item.id)"
      >
        <div class="thumb-wrap">
          <img
            :src="item.photo || '/default-avatar.png'"
            :alt="item.name"
            class="thumb-img"
            loading="eager"
            decoding="async"
          />
          <span class="thumb-likes">
            <AppIcon name="heart-filled" :size="10" />
            {{ formatCompactNumber(item.likes_count) }}
          </span>
        </div>

        <div class="card-body">
          <div class="card-top-meta">
            <h3 class="card-title">{{ item.name }}</h3>
            <span v-if="item.author_name" class="author">
              @{{ item.author_name }}
            </span>
          </div>
          <p class="card-tagline">{{ item.tagline }}</p>
          <div class="card-actions">
            <button
              type="button"
              class="chat-cta"
              @click.stop="emit('chat', item.id)"
            >
              <AppIcon name="message" :size="13" />
              <span>Начать диалог</span>
            </button>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.spotlight-section {
  margin-bottom: 14px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.section-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-secondary);
}

.spark {
  color: var(--accent-primary);
}

.desktop-arrows {
  display: none;
  gap: 6px;
}

@media (hover: hover) {
  .desktop-arrows {
    display: flex;
  }
}

.arrow-btn {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.spotlight-track {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  padding-bottom: 2px;
}
.spotlight-track::-webkit-scrollbar {
  display: none;
}

.spotlight-card {
  flex: 0 0 84%;
  max-width: 310px;
  scroll-snap-align: start;
  display: flex;
  gap: 12px;
  padding: 10px;
  border-radius: var(--radius-lg);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-card);
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    transform 0.12s ease;
  contain: layout paint;
}

.spotlight-card:hover {
  border-color: var(--border-strong);
}

.spotlight-card:active {
  transform: scale(0.985);
}

.thumb-wrap {
  position: relative;
  width: 84px;
  height: 100px;
  border-radius: var(--radius-md);
  overflow: hidden;
  flex-shrink: 0;
  background: var(--bg-elevated-2);
}

.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-likes {
  position: absolute;
  bottom: 5px;
  left: 5px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  background: rgba(10, 11, 15, 0.78);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

.card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.card-top-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.author {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 600;
}

.card-tagline {
  font-size: 12px;
  line-height: 1.35;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-actions {
  display: flex;
  align-items: center;
}

.chat-cta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-soft);
  color: var(--accent-primary);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
</style>
