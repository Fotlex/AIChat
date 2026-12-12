<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useCharactersStore } from "@/store/characters";
import type { GenderFilter, MyStatusFilter, TabFilter } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";

const store = useCharactersStore();
const isStatusOpen = ref(false);
const isSearchVisible = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);

const tabs: { key: TabFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "favorites", label: "Избранные" },
  { key: "my", label: "Мои" },
];

const genders: { key: GenderFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "F", label: "Девушки" },
  { key: "M", label: "Парни" },
];

const statusOptions: { key: MyStatusFilter; label: string }[] = [
  { key: "all", label: "Все статусы" },
  { key: "approved", label: "Опубликованы" },
  { key: "pending", label: "На модерации" },
  { key: "private", label: "Приватные" },
  { key: "rejected", label: "Отклонены" },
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

const toggleSearch = () => {
  isSearchVisible.value = !isSearchVisible.value;
  if (isSearchVisible.value) {
    requestAnimationFrame(() => searchInputRef.value?.focus());
  } else {
    store.searchQuery = "";
  }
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
    <div class="top-row">
      <div class="tab-filter" role="tablist">
        <span class="glider" :style="gliderStyle"></span>
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="store.activeTab === tab.key"
          :class="{ active: store.activeTab === tab.key }"
          @click="store.setTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>

      <button
        type="button"
        class="search-toggle-btn"
        :class="{ active: isSearchVisible || store.searchQuery.length > 0 }"
        aria-label="Поиск по загруженным"
        @click="toggleSearch"
      >
        <AppIcon :name="isSearchVisible ? 'close' : 'search'" :size="17" />
      </button>
    </div>

    <div v-if="isSearchVisible" class="search-bar">
      <AppIcon name="search" :size="16" class="search-ico" />
      <input
        ref="searchInputRef"
        v-model="store.searchQuery"
        type="text"
        placeholder="Быстрый фильтр по имени или описанию..."
      />
      <button
        v-if="store.searchQuery"
        type="button"
        class="clear-btn"
        aria-label="Очистить"
        @click="store.searchQuery = ''"
      >
        <AppIcon name="close" :size="14" />
      </button>
    </div>

    <div class="sub-controls">
      <div class="gender-pills">
        <button
          v-for="g in genders"
          :key="g.key"
          type="button"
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
          <AppIcon name="sliders" :size="13" />
          <span>{{ activeStatusLabel }}</span>
          <AppIcon
            name="chevron-down"
            :size="13"
            class="caret"
            :class="{ open: isStatusOpen }"
          />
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
        <AppIcon
          :name="store.activeSort === 'popular' ? 'sparkles' : 'clock'"
          :size="13"
        />
        <span>{{
          store.activeSort === "popular" ? "Популярные" : "Новые"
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
  padding: 6px 0 12px;
  position: relative;
  z-index: 20;
}

.top-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-filter {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  position: relative;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 3px;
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
  transition: color 0.18s ease;
}

.tab-filter button.active {
  color: var(--text-on-accent);
}

.glider {
  position: absolute;
  top: 3px;
  left: 3px;
  height: calc(100% - 6px);
  width: calc((100% - 6px) / 3);
  background: var(--accent-gradient);
  border-radius: 10px;
  transition: transform 0.24s cubic-bezier(0.25, 0.8, 0.25, 1);
  z-index: 1;
  will-change: transform;
}

.search-toggle-btn {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.search-toggle-btn.active {
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
}

.search-ico {
  color: var(--text-muted);
}

.search-bar input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: none;
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
}

.clear-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  padding: 4px;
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
  background: var(--bg-elevated);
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
  background: var(--accent-soft);
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}

.sort-pill {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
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
  transition: transform 0.2s ease;
}
.caret.open {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 176px;
  padding: 6px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-card);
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
  background: var(--bg-surface-hover);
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
