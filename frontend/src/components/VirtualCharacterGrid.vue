<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useCharactersStore, type GridSlot } from "@/store/characters";
import { useUserStore } from "@/store/user";
import CharacterCard from "./CharacterCard.vue";
import CatalogToolbar from "./CatalogToolbar.vue";
import SpotlightDeck from "./SpotlightDeck.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import { useRouter } from "vue-router";

const store = useCharactersStore();
const userStore = useUserStore();
const router = useRouter();
const parentRef = ref<HTMLElement | null>(null);
const columnsCount = ref(2);

let resizeObserver: ResizeObserver | null = null;

const updateColumns = (width: number) => {
  if (width >= 940) columnsCount.value = 4;
  else if (width >= 580) columnsCount.value = 3;
  else columnsCount.value = 2;
};

const listKey = computed(
  () =>
    `${store.activeTab}-${store.activeGender}-${store.activeSort}-${store.myStatusFilter}-${store.searchQuery}-${columnsCount.value}`,
);

const rows = computed<(GridSlot | null)[][]>(() => {
  const cols = columnsCount.value;
  const slots = store.gridSlots;
  const result: (GridSlot | null)[][] = [];
  for (let i = 0; i < slots.length; i += cols) {
    const row: (GridSlot | null)[] = [];
    for (let c = 0; c < cols; c++) {
      row.push(slots[i + c] ?? null);
    }
    result.push(row);
  }
  return result;
});

onMounted(() => {
  store.checkAndLoad();
  if (parentRef.value) {
    updateColumns(parentRef.value.clientWidth);
    resizeObserver = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) updateColumns(w);
    });
    resizeObserver.observe(parentRef.value);
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: rows.value.length,
    getScrollElement: () => parentRef.value,
    estimateSize: () => 256,
    overscan: 3,
  })),
);

const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems());
const totalSize = computed(() => rowVirtualizer.value.getTotalSize());

const handleSelect = (id: number) => {
  router.push({ name: "character-detail", params: { id } });
};

const handleEdit = (id: number) => {
  router.push({ name: "character-edit", params: { id } });
};

const openCreate = () => {
  router.push({ name: "create" });
};

const openChat = (id: number) => {
  router.push({ name: "chat", params: { id } });
};

const isOwner = (authorId: number | null) =>
  Boolean(userStore.currentUser?.id && authorId === userStore.currentUser.id);

watch(listKey, () => {
  if (parentRef.value) {
    parentRef.value.scrollTop = 0;
  }
});

watch(
  () => rowVirtualizer.value.getVirtualItems(),
  (virtualItems) => {
    if (!virtualItems.length) return;
    const lastItem = virtualItems[virtualItems.length - 1];
    if (lastItem && lastItem.index >= rows.value.length - 4) {
      store.fetchCharacters(false);
    }
  },
);
</script>

<template>
  <div ref="parentRef" class="virtual-scroll-container">
    <CatalogToolbar />

    <SpotlightDeck
      v-if="store.activeFeaturedList.length > 0"
      :items="store.activeFeaturedList"
      @select="handleSelect"
      @chat="openChat"
    />

    <div
      v-if="store.currentList.error && store.filteredItems.length === 0"
      class="state-box"
    >
      <p>{{ store.currentList.error }}</p>
      <button
        type="button"
        class="retry-btn"
        @click="store.fetchCharacters(true)"
      >
        Повторить
      </button>
    </div>

    <div
      v-else-if="
        store.currentList.isLoaded &&
        store.activeTab !== 'my' &&
        store.filteredItems.length === 0
      "
      class="state-box"
    >
      <p v-if="store.searchQuery.trim()">
        Никого не найдено по запросу «{{ store.searchQuery }}»
      </p>
      <p v-else-if="store.activeTab === 'favorites'">
        В избранном пока пусто — нажмите на сердце на карточке персонажа
      </p>
      <p v-else>Персонажи по выбранному фильтру не найдены</p>
    </div>

    <div
      v-else
      :key="listKey"
      class="virtual-sizer"
      :style="{ height: `${totalSize}px` }"
    >
      <div
        v-for="virtualRow in virtualRows"
        :key="virtualRow.key.toString()"
        class="virtual-row"
        :style="{
          height: `${virtualRow.size}px`,
          transform: `translate3d(0, ${virtualRow.start}px, 0)`,
        }"
      >
        <div
          class="row-cols"
          :style="{
            gridTemplateColumns: `repeat(${columnsCount}, minmax(0, 1fr))`,
          }"
        >
          <template
            v-for="(slot, colIdx) in rows[virtualRow.index] ?? []"
            :key="colIdx"
          >
            <div
              v-if="slot?.kind === 'create'"
              role="button"
              tabindex="0"
              class="row-item create-card"
              @click="openCreate"
              @keydown.enter.prevent="openCreate"
            >
              <div class="create-card-inner">
                <div class="create-plus" aria-hidden="true">
                  <AppIcon name="plus" :size="22" />
                </div>
                <div class="create-title">Создать героя</div>
                <div class="create-cost">
                  <span>100</span>
                  <CurrencyMark :size="12" />
                </div>
              </div>
            </div>

            <CharacterCard
              v-else
              class="row-item"
              :character="slot?.kind === 'character' ? slot.character : null"
              :show-moderation="store.activeTab === 'my'"
              :can-edit="
                slot?.kind === 'character' &&
                (store.activeTab === 'my' || isOwner(slot.character.author_id))
              "
              @select="handleSelect"
              @like="store.toggleLike"
              @edit="handleEdit"
            />
          </template>
        </div>
      </div>
    </div>

    <div v-if="store.currentList.isLoading" class="bottom-loader">
      <div class="spinner"></div>
    </div>
  </div>
</template>

<style scoped>
.virtual-scroll-container {
  height: 100%;
  width: 100%;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 0 14px 16px;
  -webkit-overflow-scrolling: touch;
}

.virtual-sizer {
  width: 100%;
  position: relative;
}

.virtual-row {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding-bottom: 12px;
}

.row-cols {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  gap: 12px;
  height: 100%;
  width: 100%;
}

.row-item {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.create-card {
  border-radius: var(--radius-lg);
  border: 1.5px dashed var(--accent-primary);
  background: var(--accent-soft);
  color: var(--text-primary);
  cursor: pointer;
  overflow: hidden;
  contain: layout paint;
  transition: transform 0.14s ease;
}

.create-card:active {
  transform: scale(0.98);
}

.create-card-inner {
  width: 100%;
  height: 100%;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
}

.create-plus {
  width: 46px;
  height: 46px;
  border-radius: var(--radius-md);
  background: var(--accent-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-on-accent);
  box-shadow: 0 6px 18px var(--accent-glow);
}

.create-title {
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}

.create-cost {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
  color: var(--text-primary);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
}

.state-box {
  text-align: center;
  padding: 52px 20px;
  color: var(--text-secondary);
  font-size: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.retry-btn {
  padding: 9px 18px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-weight: 700;
  cursor: pointer;
}

.bottom-loader {
  height: 56px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2.5px solid var(--border-strong);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
