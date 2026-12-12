<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useCharactersStore, type MyStatusFilter } from "@/store/characters";
import type { GenderFilter, TabFilter } from "@/types";

const store = useCharactersStore();
const isStatusOpen = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);

const tabs: { key: TabFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "favorites", label: "Избранные" },
  { key: "my", label: "Мои" },
];

const genders = computed<{ key: GenderFilter; label: string }[]>(() =>
  store.activeTab === "my"
    ? [
        { key: "all", label: "Все" },
        { key: "F", label: "♀ Девушки" },
        { key: "M", label: "♂ Парни" },
      ]
    : [
        { key: "F", label: "♀ Девушки" },
        { key: "M", label: "♂ Парни" },
      ],
);

const statusOptions: { key: MyStatusFilter; label: string }[] = [
  { key: "all", label: "Все статусы" },
  { key: "approved", label: "✅ Опубликованы" },
  { key: "pending", label: "⏳ На модерации" },
  { key: "private", label: "🔒 Приватные" },
  { key: "rejected", label: "❌ Отклонены" },
];

const activeStatusLabel = computed(
  () =>
    statusOptions.find((s) => s.key === store.myStatusFilter)?.label ||
    "Все статусы",
);

const gliderStyle = computed(() => {
  const index = tabs.findIndex((t) => t.key === store.activeTab);
  return { transform: `translate3d(${Math.max(0, index) * 100}%, 0, 0)` };
});

const toggleSort = () => {
  store.setSort(store.activeSort === "popular" ? "recent" : "popular");
};

const selectStatus = (status: MyStatusFilter) => {
  store.setMyStatusFilter(status);
  isStatusOpen.value = false;
};

const onDocClick = (e: MouseEvent) => {
  if (
    isStatusOpen.value &&
    dropdownRef.value &&
    !dropdownRef.value.contains(e.target as Node)
  ) {
    isStatusOpen.value = false;
  }
};

onMounted(() => document.addEventListener("click", onDocClick));
onUnmounted(() => document.removeEventListener("click", onDocClick));
</script>

<template>
  <div class="toolbar">
    <div class="tab-filter" role="tablist">
      <span class="glider" :style="gliderStyle"></span>
      <button
        v-for="tab in tabs"
        :key="tab.key"
        role="tab"
        :aria-selected="store.activeTab === tab.key"
        :class="{ active: store.activeTab === tab.key }"
        @click="store.setTab(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="sub-controls">
      <div class="gender-pills">
        <button
          v-for="g in genders"
          :key="g.key"
          class="chip"
          :class="{ active: store.activeGender === g.key }"
          @click="store.setGender(g.key)"
        >
          {{ g.label }}
        </button>
      </div>

      <div
        v-if="store.activeTab === 'my'"
        ref="dropdownRef"
        class="status-dropdown"
      >
        <button
          type="button"
          class="sort-pill"
          @click="isStatusOpen = !isStatusOpen"
          :aria-expanded="isStatusOpen"
        >
          <span>{{ activeStatusLabel }}</span>
          <span class="caret" :class="{ open: isStatusOpen }">▾</span>
        </button>

        <transition name="pop">
          <div v-if="isStatusOpen" class="dropdown-menu" role="menu">
            <button
              v-for="st in statusOptions"
              :key="st.key"
              type="button"
              role="menuitem"
              class="dropdown-item"
              :class="{ active: store.myStatusFilter === st.key }"
              @click="selectStatus(st.key)"
            >
              {{ st.label }}
            </button>
          </div>
        </transition>
      </div>

      <button v-else type="button" class="sort-pill" @click="toggleSort">
        <span>{{
          store.activeSort === "popular" ? "🔥 Топ" : "✨ Новые"
        }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 0 12px;
  position: relative;
  z-index: 20;
}

.tab-filter {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  position: relative;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  padding: 4px;
}

.tab-filter button {
  position: relative;
  z-index: 2;
  padding: 8px 4px;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: color 0.2s ease;
}

.tab-filter button.active {
  color: #ffffff;
}

.glider {
  position: absolute;
  top: 4px;
  left: 4px;
  height: calc(100% - 8px);
  width: calc((100% - 8px) / 3);
  background: var(--accent-gradient);
  box-shadow: 0 4px 12px var(--accent-glow);
  border-radius: var(--radius-pill);
  transition: transform 0.25s cubic-bezier(0.25, 0.8, 0.25, 1);
  z-index: 1;
  will-change: transform;
}

.sub-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.gender-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}
.gender-pills::-webkit-scrollbar {
  display: none;
}

.chip {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.chip.active {
  background: rgba(255, 255, 255, 0.14);
  border-color: var(--accent-primary);
  color: var(--text-primary);
}

.sort-pill {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface-elevated);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.status-dropdown {
  position: relative;
  flex-shrink: 0;
}

.caret {
  font-size: 10px;
  transition: transform 0.2s ease;
}
.caret.open {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 175px;
  padding: 6px;
  border-radius: var(--radius-md);
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 50;
}

.dropdown-item {
  width: 100%;
  text-align: left;
  padding: 9px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.dropdown-item:hover,
.dropdown-item.active {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-primary);
}

.dropdown-item.active {
  color: var(--accent-primary);
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.14s ease,
    transform 0.14s ease;
  transform-origin: top right;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-4px);
}
</style>
