<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useCharactersStore } from "@/store/characters";
import { useTelegram } from "@/composables/useTelegram";
import type {
  GenderFilter,
  MyStatusFilter,
  SortOption,
  TabFilter,
} from "@/types";
import AppIcon, { type IconName } from "@/components/ui/AppIcon.vue";

const store = useCharactersStore();
const { haptic } = useTelegram();

const isSearchOpen = ref(false);
const isStatusOpen = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);

const TABS: { key: TabFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "favorites", label: "Избранное" },
  { key: "my", label: "Мои" },
];

const GENDERS: { key: GenderFilter; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "F", label: "Девушки" },
  { key: "M", label: "Парни" },
];

const SORTS: { key: SortOption; label: string; icon: IconName }[] = [
  { key: "popular", label: "Популярные", icon: "flame" },
  { key: "recent", label: "Новые", icon: "clock" },
];

const STATUSES: { key: MyStatusFilter; label: string; tone: string }[] = [
  { key: "all", label: "Любой статус", tone: "none" },
  { key: "approved", label: "В каталоге", tone: "ok" },
  { key: "pending", label: "На проверке", tone: "warn" },
  { key: "private", label: "Приватные", tone: "mute" },
  { key: "rejected", label: "Отклонены", tone: "bad" },
];

const activeStatus = computed(
  () => STATUSES.find((s) => s.key === store.myStatusFilter) ?? STATUSES[0]!,
);

const currentSort = computed(
  () => SORTS.find((s) => s.key === store.activeSort) ?? SORTS[0]!,
);

function setTab(tab: TabFilter) {
  isStatusOpen.value = false;
  store.setTab(tab);
}

function toggleSort() {
  haptic("select");
  store.setSort(store.activeSort === "popular" ? "recent" : "popular");
}

function pickStatus(key: MyStatusFilter) {
  haptic("select");
  store.setMyStatusFilter(key);
  isStatusOpen.value = false;
}

async function openSearch() {
  isStatusOpen.value = false;
  isSearchOpen.value = true;
  await nextTick();
  inputRef.value?.focus();
}

function closeSearch() {
  isSearchOpen.value = false;
  store.searchQuery = "";
}
</script>

<template>
  <div class="toolbar" @keydown.esc="isStatusOpen = false">
    <div class="tabs-row">
      <div class="tabs" role="tablist">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          role="tab"
          class="tab display"
          :class="{ 'is-active': store.activeTab === t.key }"
          :aria-selected="store.activeTab === t.key"
          @click="setTab(t.key)"
        >
          {{ t.label }}
        </button>
      </div>

      <button
        type="button"
        class="icon-btn"
        :class="{ 'is-on': isSearchOpen || store.searchQuery }"
        :aria-label="isSearchOpen ? 'Закрыть поиск' : 'Поиск'"
        @click="isSearchOpen ? closeSearch() : openSearch()"
      >
        <AppIcon :name="isSearchOpen ? 'close' : 'search'" :size="18" />
      </button>
    </div>

    <div v-if="isSearchOpen" class="search">
      <AppIcon name="search" :size="16" class="search-ico" />
      <input
        ref="inputRef"
        v-model="store.searchQuery"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        placeholder="Имя, описание или автор"
      />
    </div>

    <div v-else class="filters">
      <div class="chips no-scrollbar">
        <button
          v-for="g in GENDERS"
          :key="g.key"
          type="button"
          class="chip"
          :class="{ 'is-active': store.activeGender === g.key }"
          @click="store.setGender(g.key)"
        >
          {{ g.label }}
        </button>
      </div>

      <div class="side">
        <div v-if="store.activeTab === 'my'" class="menu">
          <button
            type="button"
            class="chip select"
            :class="{
              'is-active': store.myStatusFilter !== 'all',
              'is-open': isStatusOpen,
            }"
            aria-haspopup="listbox"
            :aria-expanded="isStatusOpen"
            @click="isStatusOpen = !isStatusOpen"
          >
            <span class="tone" :class="activeStatus.tone"></span>
            <span>{{ activeStatus.label }}</span>
            <AppIcon name="chevron-down" :size="14" class="caret" />
          </button>

          <div
            v-if="isStatusOpen"
            class="catcher"
            aria-hidden="true"
            @click="isStatusOpen = false"
          ></div>

          <transition name="menu">
            <ul v-if="isStatusOpen" class="menu-list" role="listbox">
              <li v-for="s in STATUSES" :key="s.key">
                <button
                  type="button"
                  role="option"
                  class="menu-item"
                  :class="{ 'is-selected': store.myStatusFilter === s.key }"
                  :aria-selected="store.myStatusFilter === s.key"
                  @click="pickStatus(s.key)"
                >
                  <span class="tone" :class="s.tone"></span>
                  {{ s.label }}
                  <AppIcon
                    v-if="store.myStatusFilter === s.key"
                    name="check"
                    :size="15"
                    class="menu-check"
                  />
                </button>
              </li>
            </ul>
          </transition>
        </div>

        <template v-else>
          <button
            type="button"
            class="chip sort-toggle"
            :aria-label="`Сортировка: ${currentSort.label}. Нажмите, чтобы сменить`"
            @click="toggleSort"
          >
            <transition name="swap" mode="out-in">
              <span :key="currentSort.key" class="sort-inner">
                <AppIcon :name="currentSort.icon" :size="14" />
                {{ currentSort.label }}
              </span>
            </transition>
            <span class="pager" aria-hidden="true">
              <i :class="{ on: store.activeSort === 'popular' }"></i>
              <i :class="{ on: store.activeSort === 'recent' }"></i>
            </span>
          </button>

          <div class="sort-seg" role="radiogroup" aria-label="Сортировка">
            <button
              v-for="s in SORTS"
              :key="s.key"
              type="button"
              role="radio"
              class="chip"
              :class="{ 'is-active': store.activeSort === s.key }"
              :aria-checked="store.activeSort === s.key"
              @click="store.setSort(s.key)"
            >
              <AppIcon :name="s.icon" :size="14" />
              {{ s.label }}
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 16px;
}

.tabs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.tabs {
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
}

.tab {
  position: relative;
  padding: 6px 0 8px;
  font-size: 19px;
  color: var(--c-text-3);
  transition: color var(--t-base);
}

.tab::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--c-accent);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--t-slow) var(--ease-out);
}

.tab.is-active {
  color: var(--c-text);
}
.tab.is-active::after {
  transform: scaleX(1);
}

.search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-accent-line);
}

.search-ico {
  color: var(--c-text-3);
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  outline: none;
  color: var(--c-text);
}

.search input::-webkit-search-cancel-button {
  display: none;
}

.filters {
  display: flex;
  align-items: center;
  gap: 8px;
}

.chips {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  margin-left: -16px;
  padding-left: 16px;
}

.side {
  flex-shrink: 0;
  position: relative;
}

.menu {
  position: relative;
}

.select {
  padding-right: 10px;
}

.select .caret {
  transition: transform var(--t-base) var(--ease-out);
}

.select.is-open .caret {
  transform: rotate(180deg);
}

.tone {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--c-text-3);
}
.tone.none {
  display: none;
}
.tone.ok {
  background: var(--c-success);
}
.tone.warn {
  background: var(--c-warn);
}
.tone.bad {
  background: var(--c-danger);
}

.catcher {
  position: fixed;
  inset: 0;
  z-index: 20;
}

.menu-list {
  position: absolute;
  z-index: 30;
  top: calc(100% + 8px);
  right: 0;
  min-width: 210px;
  padding: 6px;
  list-style: none;
  background: var(--c-s1);
  border: 1px solid var(--c-line-strong);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-2);
  transform-origin: top right;
}

.menu-item {
  width: 100%;
  height: 42px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  font-size: 14px;
  font-weight: 600;
  color: var(--c-text-2);
  text-align: left;
}

.menu-item.is-selected {
  color: var(--c-text);
  background: var(--c-s2);
}

@media (hover: hover) {
  .menu-item:hover {
    background: var(--c-s2);
  }
}

.menu-check {
  margin-left: auto;
  color: var(--c-accent);
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity var(--t-fast) ease,
    transform var(--t-base) var(--ease-out);
}
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translate3d(0, -4px, 0) scale(0.96);
}

.sort-toggle {
  gap: 9px;
  color: var(--c-text);
  border-color: var(--c-line-strong);
}

.sort-inner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.pager {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
}

.pager i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.28;
  transition: opacity var(--t-base);
}

.pager i.on {
  opacity: 1;
}

.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 110ms ease,
    transform 160ms var(--ease-out);
}
.swap-enter-from {
  opacity: 0;
  transform: translate3d(0, 6px, 0);
}
.swap-leave-to {
  opacity: 0;
  transform: translate3d(0, -6px, 0);
}

.sort-seg {
  display: none;
}

@media (min-width: 720px) {
  .sort-toggle {
    display: none;
  }
  .sort-seg {
    display: flex;
    gap: 6px;
  }
}
</style>
