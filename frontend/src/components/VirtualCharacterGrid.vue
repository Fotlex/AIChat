<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useCharactersStore } from "@/store/characters";
import CharacterCard from "./CharacterCard.vue";
import CatalogToolbar from "./CatalogToolbar.vue";
import FeaturedCarousel from "./FeaturedCarousel.vue";
import { useRouter } from "vue-router";

const store = useCharactersStore();
const router = useRouter();
const parentRef = ref<HTMLElement | null>(null);

const listKey = computed(
  () =>
    `${store.activeTab}-${store.activeGender}-${store.activeSort}-${store.myStatusFilter}`,
);

onMounted(() => {
  store.checkAndLoad();
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: store.chunkedSlots.length,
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

const openCreate = () => {
  router.push({ name: "create" });
};

const openChat = (id: number) => {
  router.push({ name: "chat", params: { id } });
};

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
    if (lastItem && lastItem.index >= store.chunkedSlots.length - 4) {
      store.fetchCharacters(false);
    }
  },
);
</script>

<template>
  <div ref="parentRef" class="virtual-scroll-container">
    <CatalogToolbar />

    <FeaturedCarousel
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
      <button class="retry-btn" @click="store.fetchCharacters(true)">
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
      <p v-if="store.activeTab === 'favorites'">
        В избранном пока пусто — нажмите ❤️ на карточке персонажа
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
        <div class="row-cols">
          <template
            v-for="(slot, colIdx) in store.chunkedSlots[virtualRow.index] ?? [
              null,
              null,
            ]"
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
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </div>
                <div class="create-title">Создать героя</div>
                <div class="create-cost">100 💎</div>
              </div>
            </div>

            <CharacterCard
              v-else
              class="row-item"
              :character="slot?.kind === 'character' ? slot.character : null"
              :show-moderation="store.activeTab === 'my'"
              @select="handleSelect"
              @like="store.toggleLike"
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
  padding: 0 14px;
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
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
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
  border: 1px dashed rgba(139, 92, 246, 0.55);
  background: linear-gradient(
    160deg,
    rgba(139, 92, 246, 0.14) 0%,
    rgba(255, 255, 255, 0.03) 100%
  );
  color: var(--text-primary);
  cursor: pointer;
  overflow: hidden;
  contain: layout paint;
}

.create-card-inner {
  width: 100%;
  height: 100%;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.create-plus {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--accent-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 6px 18px var(--accent-glow);
}

.create-title {
  font-size: 15px;
  font-weight: 800;
  text-align: center;
}

.create-cost {
  font-size: 12px;
  font-weight: 700;
  color: var(--crystal);
  background: rgba(129, 178, 255, 0.12);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
}

.state-box {
  text-align: center;
  padding: 56px 20px;
  color: var(--text-secondary);
  font-size: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.retry-btn {
  padding: 8px 16px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-gradient);
  color: #fff;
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
  border: 2.5px solid rgba(255, 255, 255, 0.16);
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
