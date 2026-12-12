import { defineStore } from "pinia";
import { getCharacters, toggleFavoriteApi } from "@/api";
import type {
  Character,
  GenderFilter,
  MyStatusFilter,
  SortOption,
  TabFilter,
} from "@/types";
import { computed, ref, shallowRef, triggerRef } from "vue";
import { useTelegram } from "@/composables/useTelegram";

interface ListState {
  items: Character[];
  ids: Set<number>;
  nextCursor: string | null;
  isLoading: boolean;
  isLoaded: boolean;
  loadedAt: number;
  error: string | null;
}

export type GridSlot =
  | { kind: "create" }
  | { kind: "character"; character: Character };

const CACHE_TTL_MS = 60_000;

export const useCharactersStore = defineStore("characters", () => {
  const storage: Record<string, ListState> = {};
  const characterCache = shallowRef(new Map<number, Character>());
  const featuredByGender = shallowRef<Record<GenderFilter, Character[]>>({
    all: [],
    F: [],
    M: [],
  });

  const activeTab = ref<TabFilter>("all");
  const catalogGender = ref<GenderFilter>("all");
  const myGender = ref<GenderFilter>("all");
  const activeSort = ref<SortOption>("popular");
  const myStatusFilter = ref<MyStatusFilter>("all");
  const searchQuery = ref("");

  const activeGender = computed<GenderFilter>(() =>
    activeTab.value === "my" ? myGender.value : catalogGender.value,
  );

  const activeFeaturedList = computed<Character[]>(() => {
    if (
      activeTab.value !== "all" ||
      activeSort.value !== "popular" ||
      searchQuery.value.trim() !== ""
    ) {
      return [];
    }
    return featuredByGender.value[catalogGender.value] ?? [];
  });

  let activeAbortController: AbortController | null = null;

  const currentList = shallowRef<ListState>({
    items: [],
    ids: new Set(),
    nextCursor: null,
    isLoading: false,
    isLoaded: false,
    loadedAt: 0,
    error: null,
  });

  function getListKey(
    tab = activeTab.value,
    gender = activeGender.value,
    sort = activeSort.value,
  ) {
    const effectiveGender = tab === "my" ? "all" : gender;
    const effectiveSort = tab === "my" ? "recent" : sort;
    return `${tab}_${effectiveGender}_${effectiveSort}`;
  }

  function ensureState(key: string): ListState {
    if (!storage[key]) {
      storage[key] = {
        items: [],
        ids: new Set(),
        nextCursor: null,
        isLoading: false,
        isLoaded: false,
        loadedAt: 0,
        error: null,
      };
    }
    return storage[key];
  }

  function syncCurrent() {
    currentList.value = ensureState(getListKey());
  }

  function cacheCharacter(char: Character) {
    const existing = characterCache.value.get(char.id);
    const merged = existing ? { ...existing, ...char } : char;
    characterCache.value.set(char.id, merged);

    for (const key in storage) {
      const state = storage[key];
      if (!state) continue;
      const idx = state.items.findIndex((c) => c.id === char.id);
      if (idx !== -1) {
        state.items[idx] = { ...state.items[idx]!, ...merged };
      }
    }

    (["all", "F", "M"] as GenderFilter[]).forEach((g) => {
      const idx = featuredByGender.value[g].findIndex((c) => c.id === char.id);
      if (idx !== -1) {
        featuredByGender.value[g][idx] = {
          ...featuredByGender.value[g][idx]!,
          ...merged,
        };
      }
    });

    triggerRef(featuredByGender);
    triggerRef(characterCache);
    triggerRef(currentList);
  }

  function removeCharacterLocally(charId: number) {
    characterCache.value.delete(charId);
    for (const key in storage) {
      const state = storage[key];
      if (!state) continue;
      if (state.ids.has(charId)) {
        state.ids.delete(charId);
        state.items = state.items.filter((c) => c.id !== charId);
      }
    }
    (["all", "F", "M"] as GenderFilter[]).forEach((g) => {
      featuredByGender.value[g] = featuredByGender.value[g].filter(
        (c) => c.id !== charId,
      );
    });
    triggerRef(featuredByGender);
    triggerRef(characterCache);
    triggerRef(currentList);
  }

  function getCachedCharacter(id: number): Character | null {
    const fromMap = characterCache.value.get(id);
    if (fromMap) return fromMap;
    for (const key in storage) {
      const found = storage[key]?.items.find((c) => c.id === id);
      if (found) return found;
    }
    return null;
  }

  const filteredItems = computed(() => {
    let raw = currentList.value.items;

    if (activeTab.value === "my") {
      raw = raw.filter((c) => {
        if (
          myGender.value !== "all" &&
          c.gender &&
          c.gender !== myGender.value
        ) {
          return false;
        }
        if (
          myStatusFilter.value !== "all" &&
          c.moderation_status !== myStatusFilter.value
        ) {
          return false;
        }
        return true;
      });
    }

    const q = searchQuery.value.trim().toLowerCase();
    if (!q) return raw;

    return raw.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q) ||
        (c.author_name && c.author_name.toLowerCase().includes(q)),
    );
  });

  const gridSlots = computed<GridSlot[]>(() => {
    const slots: GridSlot[] = [];
    if (activeTab.value === "my" && searchQuery.value.trim() === "") {
      slots.push({ kind: "create" });
    }
    for (const char of filteredItems.value) {
      slots.push({ kind: "character", character: char });
    }
    return slots;
  });

  function isStale(list: ListState): boolean {
    return !list.isLoaded || Date.now() - list.loadedAt > CACHE_TTL_MS;
  }

  function setTab(tab: TabFilter) {
    if (activeTab.value === tab) return;
    activeTab.value = tab;
    syncCurrent();
    if (isStale(currentList.value)) {
      fetchCharacters(true);
    }
  }

  function setGender(gender: GenderFilter) {
    if (activeTab.value === "my") {
      myGender.value = gender;
      return;
    }
    if (catalogGender.value === gender) return;
    catalogGender.value = gender;
    syncCurrent();
    if (isStale(currentList.value)) {
      fetchCharacters(true);
    }
  }

  function setSort(sort: SortOption) {
    if (activeSort.value === sort) return;
    activeSort.value = sort;
    syncCurrent();
    if (isStale(currentList.value)) {
      fetchCharacters(true);
    }
  }

  function setMyStatusFilter(status: MyStatusFilter) {
    myStatusFilter.value = status;
  }

  function checkAndLoad() {
    if (isStale(currentList.value)) {
      fetchCharacters(currentList.value.isLoaded);
    }
  }

  function invalidateTab(tab: TabFilter) {
    for (const key in storage) {
      if (key.startsWith(`${tab}_`)) {
        delete storage[key];
      }
    }
    syncCurrent();
  }

  async function toggleLike(characterId: number) {
    const targetChar = getCachedCharacter(characterId);
    if (!targetChar) return;

    const { haptic } = useTelegram();
    haptic("light");

    const prevFav = targetChar.is_favorite;
    const prevLikes = targetChar.likes_count;
    const nextFav = !prevFav;
    const nextLikes = Math.max(0, prevLikes + (nextFav ? 1 : -1));

    const applyValues = (fav: boolean, likes: number) => {
      const cached = characterCache.value.get(characterId);
      if (cached) {
        cached.is_favorite = fav;
        cached.likes_count = likes;
      }
      for (const key in storage) {
        const state = storage[key];
        if (!state) continue;
        const item = state.items.find((c) => c.id === characterId);
        if (item) {
          item.is_favorite = fav;
          item.likes_count = likes;
        }
      }
      (["all", "F", "M"] as GenderFilter[]).forEach((g) => {
        const idx = featuredByGender.value[g].findIndex(
          (c) => c.id === characterId,
        );
        if (idx !== -1) {
          featuredByGender.value[g][idx]!.is_favorite = fav;
          featuredByGender.value[g][idx]!.likes_count = likes;
        }
      });
      triggerRef(featuredByGender);
      triggerRef(characterCache);
      triggerRef(currentList);
    };

    applyValues(nextFav, nextLikes);

    for (const key in storage) {
      if (!key.startsWith("favorites_")) continue;
      const favState = storage[key];
      if (!favState?.isLoaded) continue;
      const matchesGender =
        key.includes("_all_") ||
        !targetChar.gender ||
        key.includes(`_${targetChar.gender}_`);
      if (nextFav && matchesGender && !favState.ids.has(characterId)) {
        favState.items.unshift({
          ...targetChar,
          is_favorite: true,
          likes_count: nextLikes,
        });
        favState.ids.add(characterId);
      } else if (!nextFav && favState.ids.has(characterId)) {
        favState.items = favState.items.filter((c) => c.id !== characterId);
        favState.ids.delete(characterId);
      }
    }
    triggerRef(currentList);

    try {
      await toggleFavoriteApi(characterId);
    } catch {
      applyValues(prevFav, prevLikes);
      invalidateTab("favorites");
    }
  }

  async function fetchCharacters(reset = false) {
    const key = getListKey();
    const list = ensureState(key);

    if (!reset && (list.isLoading || (list.isLoaded && !list.nextCursor))) {
      return;
    }

    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();

    list.isLoading = true;
    list.error = null;
    triggerRef(currentList);

    try {
      const reqTab = activeTab.value;
      const reqGender: GenderFilter =
        reqTab === "my" ? "all" : catalogGender.value;
      const reqSort: SortOption = reqTab === "my" ? "recent" : activeSort.value;

      const response = await getCharacters({
        tab: reqTab,
        gender: reqGender,
        sort: reqSort,
        cursor: reset ? null : list.nextCursor,
        signal: activeAbortController.signal,
      });

      if (reset) {
        list.items = [];
        list.ids.clear();
      }

      for (const char of response.items) {
        characterCache.value.set(char.id, char);
        if (!list.ids.has(char.id)) {
          list.ids.add(char.id);
          list.items.push(char);
        }
      }

      if (reqTab === "all" && reqSort === "popular") {
        if (response.featured_list && response.featured_list.length > 0) {
          featuredByGender.value[reqGender] = response.featured_list;
          triggerRef(featuredByGender);
        } else if (
          featuredByGender.value[reqGender].length === 0 &&
          list.items.length > 0
        ) {
          featuredByGender.value[reqGender] = list.items.slice(0, 5);
          triggerRef(featuredByGender);
        }
      }

      list.nextCursor = response.next_cursor;
      list.isLoaded = true;
      list.loadedAt = Date.now();
      triggerRef(characterCache);
    } catch (e: unknown) {
      const err = e as { name?: string; code?: string };
      if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
        return;
      }
      list.error = "Не удалось загрузить персонажей";
    } finally {
      list.isLoading = false;
      triggerRef(currentList);
    }
  }

  syncCurrent();

  return {
    activeTab,
    activeGender,
    activeSort,
    myStatusFilter,
    searchQuery,
    currentList,
    filteredItems,
    gridSlots,
    activeFeaturedList,
    setTab,
    setGender,
    setSort,
    setMyStatusFilter,
    fetchCharacters,
    checkAndLoad,
    invalidateTab,
    cacheCharacter,
    removeCharacterLocally,
    getCachedCharacter,
    toggleLike,
  };
});
