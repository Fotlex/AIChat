<script setup lang="ts">
import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from "vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useRouter } from "vue-router";
import { useCharactersStore, type GridSlot } from "@/store/characters";
import { useUserStore } from "@/store/user";
import { TAB_RESELECT_EVENT } from "@/router/navigation";
import CharacterCard from "./CharacterCard.vue";
import CatalogToolbar from "./CatalogToolbar.vue";
import FeaturedStage from "./FeaturedStage.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const GAP = 12;
const CARD_RATIO = 1.38;
const CREATE_COST = 100;
const SKELETONS = 6;

const store = useCharactersStore();
const userStore = useUserStore();
const router = useRouter();

const scrollRef = ref<HTMLElement | null>(null);
const headRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);

const columns = ref(2);
const rowHeight = ref(250);
const scrollMargin = ref(0);

const stagger = computed(() => Math.round((rowHeight.value - GAP) * 0.16));

function relayout() {
  const list = listRef.value;
  if (!list) return;
  const width = list.clientWidth;
  if (!width) return;
  const cols = width >= 1040 ? 5 : width >= 780 ? 4 : width >= 540 ? 3 : 2;
  const colWidth = (width - GAP * (cols - 1)) / cols;
  columns.value = cols;
  rowHeight.value = Math.round(colWidth * CARD_RATIO) + GAP;
  scrollMargin.value = list.offsetTop;
}

let ro: ResizeObserver | null = null;

onMounted(() => {
  relayout();
  ro = new ResizeObserver(relayout);
  if (scrollRef.value) ro.observe(scrollRef.value);
  if (headRef.value) ro.observe(headRef.value);
});

const rows = computed<GridSlot[][]>(() => {
  const cols = columns.value;
  const slots = store.gridSlots;
  const result: GridSlot[][] = [];
  for (let i = 0; i < slots.length; i += cols) {
    result.push(slots.slice(i, i + cols));
  }
  return result;
});

const virtualizer = useVirtualizer(
  computed(() => ({
    count: rows.value.length,
    getScrollElement: () => scrollRef.value,
    estimateSize: () => rowHeight.value,
    overscan: 2,
    scrollMargin: scrollMargin.value,
  })),
);

watch([rowHeight, columns], () => virtualizer.value.measure());

const virtualRows = computed(() => virtualizer.value.getVirtualItems());
const totalSize = computed(() => virtualizer.value.getTotalSize());

watch(virtualRows, (items) => {
  const last = items[items.length - 1];
  if (last && last.index >= rows.value.length - 3) {
    store.fetchCharacters(false);
  }
});

const listKey = computed(
  () =>
    `${store.activeTab}-${store.activeGender}-${store.activeSort}-${store.myStatusFilter}`,
);

watch(listKey, () => {
  if (scrollRef.value) scrollRef.value.scrollTop = 0;
});

const showSkeleton = computed(
  () => !store.currentList.isLoaded && store.filteredItems.length === 0,
);

const showEmpty = computed(
  () =>
    store.currentList.isLoaded &&
    store.activeTab !== "my" &&
    store.filteredItems.length === 0,
);

const isOwner = (authorId: number | null) =>
  Boolean(userStore.currentUser?.id && authorId === userStore.currentUser.id);

const slotKey = (slot: GridSlot) =>
  slot.kind === "create" ? "create" : slot.character.id;

const slotSig = (slot: GridSlot) =>
  slot.kind === "create"
    ? "create"
    : `${slot.character.id}:${slot.character.is_favorite}:${slot.character.likes_count}:${slot.character.photo}:${slot.character.name}:${slot.character.moderation_status}`;

const openDetail = (id: number) =>
  router.push({ name: "character-detail", params: { id } });
const openEdit = (id: number) =>
  router.push({ name: "character-edit", params: { id } });
const openChat = (id: number) => router.push({ name: "chat", params: { id } });
const openCreate = () => router.push({ name: "create" });

const onReselect = (e: Event) => {
  if ((e as CustomEvent<string>).detail === "characters") {
    scrollRef.value?.scrollTo({ top: 0, behavior: "smooth" });
  }
};

onActivated(() => {
  window.addEventListener(TAB_RESELECT_EVENT, onReselect);
  store.checkAndLoad();
  relayout();
});

onDeactivated(() => {
  window.removeEventListener(TAB_RESELECT_EVENT, onReselect);
});

onBeforeUnmount(() => {
  window.removeEventListener(TAB_RESELECT_EVENT, onReselect);
  ro?.disconnect();
});
</script>

<template>
  <div ref="scrollRef" class="catalog scroll-y">
    <div ref="headRef" class="frame head">
      <CatalogToolbar />
      <FeaturedStage
        v-if="store.activeFeaturedList.length > 0"
        :items="store.activeFeaturedList"
        @select="openDetail"
        @chat="openChat"
      />
    </div>

    <div ref="listRef" class="frame">
      <div v-if="showSkeleton" class="skeleton-grid">
        <div
          v-for="n in SKELETONS"
          :key="n"
          class="skeleton"
          :class="{ shifted: n % 2 === 0 }"
        ></div>
      </div>

      <div
        v-else-if="store.currentList.error && store.filteredItems.length === 0"
        class="state"
      >
        <p>{{ store.currentList.error }}</p>
        <button
          type="button"
          class="btn btn-soft btn-sm"
          @click="store.fetchCharacters(true)"
        >
          <AppIcon name="refresh" :size="15" />
          Повторить
        </button>
      </div>

      <div v-else-if="showEmpty" class="state">
        <AppIcon
          :name="store.activeTab === 'favorites' ? 'heart' : 'search'"
          :size="28"
          class="state-ico"
        />
        <p v-if="store.searchQuery.trim()">
          Никого не нашлось по запросу «{{ store.searchQuery }}»
        </p>
        <p v-else-if="store.activeTab === 'favorites'">
          Здесь появятся персонажи, которых вы отметите сердцем
        </p>
        <p v-else>По этому фильтру пока пусто</p>
      </div>

      <div
        v-else
        class="sizer"
        :style="{
          height: `${totalSize + stagger}px`,
          '--stagger': `${stagger}px`,
        }"
      >
        <div
          v-for="row in virtualRows"
          :key="String(row.key)"
          class="vrow"
          :style="{
            height: `${rowHeight}px`,
            transform: `translate3d(0, ${row.start - scrollMargin}px, 0)`,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }"
        >
          <div
            v-for="(slot, ci) in rows[row.index] ?? []"
            :key="slotKey(slot)"
            v-memo="[slotSig(slot), ci, store.activeTab]"
            class="cell"
            :class="{ shifted: ci % 2 === 1 }"
          >
            <button
              v-if="slot.kind === 'create'"
              type="button"
              class="create-card"
              @click="openCreate"
            >
              <span class="create-orb">
                <AppIcon name="wand" :size="22" :stroke="2" />
              </span>
              <span class="create-title display">Новый герой</span>
              <span class="create-cost">
                {{ CREATE_COST }}
                <CurrencyMark :size="13" />
              </span>
            </button>

            <CharacterCard
              v-else
              :character="slot.character"
              :eager="row.index === 0"
              :show-moderation="store.activeTab === 'my'"
              :can-edit="
                store.activeTab === 'my' || isOwner(slot.character.author_id)
              "
              @select="openDetail"
              @like="store.toggleLike"
              @edit="openEdit"
            />
          </div>
        </div>
      </div>

      <div
        v-if="store.currentList.isLoading && store.filteredItems.length > 0"
        class="more-loader"
      >
        <div class="spinner"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.catalog {
  position: relative;
  height: 100%;
  width: 100%;
  padding: 0 16px var(--dock-space, 24px);
}

.frame {
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}

.head {
  position: relative;
  z-index: 10;
}

.sizer {
  position: relative;
  width: 100%;
}

.vrow {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  display: grid;
  gap: 12px;
  padding-bottom: 12px;
}

.cell {
  min-width: 0;
  min-height: 0;
}

.cell.shifted {
  transform: translate3d(0, var(--stagger), 0);
}

.create-card {
  width: 100%;
  height: 100%;
  border-radius: var(--r-lg);
  border: 1.5px dashed var(--c-accent-line);
  background: var(--c-accent-soft);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--c-text);
  transition: transform var(--t-fast) var(--ease-out);
}

.create-card:active {
  transform: scale(0.97);
}

.create-orb {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent);
  color: var(--c-accent-ink);
}

.create-title {
  font-size: 18px;
}

.create-cost {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  font-size: 12px;
  font-weight: 800;
}

.skeleton-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (min-width: 540px) {
  .skeleton-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 780px) {
  .skeleton-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.skeleton-grid .skeleton {
  aspect-ratio: 1 / 1.38;
}

.skeleton-grid .skeleton.shifted {
  transform: translate3d(0, 36px, 0);
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 64px 24px;
  text-align: center;
  color: var(--c-text-2);
  font-size: 14px;
  line-height: 1.5;
}

.state-ico {
  color: var(--c-text-3);
}

.more-loader {
  display: flex;
  justify-content: center;
  padding: 24px 0 8px;
}
</style>
