<script lang="ts">
import type { Character } from "@/types";

interface ProfileEntry {
  at: number;
  user: { id?: number; username: string | null };
  chars: Character[];
}

const PROFILE_TTL_MS = 60_000;
const profileCache = new Map<number, ProfileEntry>();
</script>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { getAuthorProfile, getSettingsInfo } from "@/api/userApi";
import { goBack } from "@/router/navigation";
import { formatCompactNumber } from "@/utils/format";
import BackButton from "@/components/BackButton.vue";
import CharacterCard from "@/components/CharacterCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const charStore = useCharactersStore();

const targetId = Number(route.params.id);
const entry = ref<ProfileEntry | null>(profileCache.get(targetId) ?? null);
const failed = ref(false);

const isMine = computed(() => targetId === userStore.currentUser?.id);

const chars = computed<Character[]>(() =>
  (entry.value?.chars ?? []).map((c) => ({
    ...(charStore.getCachedCharacter(c.id) ?? c),
  })),
);

const totalLikes = computed(() =>
  chars.value.reduce((sum, c) => sum + (c.likes_count || 0), 0),
);

const name = computed(() => entry.value?.user.username || "автор");
const initial = computed(() => name.value.charAt(0).toUpperCase());

onMounted(async () => {
  await userStore.bootstrap();
  const cached = entry.value;
  const fresh = cached && Date.now() - cached.at < PROFILE_TTL_MS;
  if (fresh && !isMine.value) return;

  try {
    let next: ProfileEntry;
    if (isMine.value) {
      const d = await getSettingsInfo();
      next = { at: Date.now(), user: d.user, chars: d.my_characters };
    } else {
      const d = await getAuthorProfile(targetId);
      next = { at: Date.now(), user: d.user, chars: d.characters };
    }
    for (const c of next.chars) charStore.cacheCharacter(c);
    profileCache.set(targetId, next);
    entry.value = next;
  } catch {
    if (!cached) failed.value = true;
  }
});

const openDetail = (id: number) =>
  router.push({ name: "character-detail", params: { id } });
const openEdit = (id: number) =>
  router.push({ name: "character-edit", params: { id } });
</script>

<template>
  <div class="profile page-in">
    <header class="bar">
      <BackButton @click="goBack(router)" />
      <span class="bar-spacer"></span>
      <button
        v-if="isMine"
        type="button"
        class="icon-btn"
        aria-label="Настройки"
        @click="router.push({ name: 'me' })"
      >
        <AppIcon name="sliders" :size="17" />
      </button>
    </header>

    <div v-if="failed" class="state">
      <p>Профиль не найден</p>
      <button type="button" class="btn btn-soft" @click="router.replace('/')">
        В ленту
      </button>
    </div>

    <div v-else-if="!entry" class="state">
      <div class="spinner"></div>
    </div>

    <div v-else class="scroll scroll-y">
      <div class="frame">
        <section class="hero">
          <span class="ava display">{{ initial }}</span>
          <h1 class="handle display">@{{ name }}</h1>
          <p class="role">{{ isMine ? "Это вы" : "Автор персонажей" }}</p>

          <div class="facts">
            <span class="fact">
              <strong>{{ chars.length }}</strong>
              героев
            </span>
            <span class="dot" aria-hidden="true"></span>
            <span class="fact">
              <AppIcon name="heart-filled" :size="13" class="like" />
              <strong>{{ formatCompactNumber(totalLikes) }}</strong>
            </span>
          </div>
        </section>

        <div class="list-head">
          <span class="eyebrow">{{
            isMine ? "Ваши герои" : "Герои автора"
          }}</span>
          <button
            v-if="isMine"
            type="button"
            class="btn btn-soft btn-sm"
            @click="router.push({ name: 'create' })"
          >
            <AppIcon name="wand" :size="15" />
            Новый
          </button>
        </div>

        <div v-if="!chars.length" class="empty">
          <AppIcon name="sparkles" :size="26" />
          <p>
            {{
              isMine
                ? "Создайте первого героя — он появится здесь"
                : "У автора пока нет публичных героев"
            }}
          </p>
        </div>

        <div v-else class="grid">
          <div v-for="(c, i) in chars" :key="c.id" class="cell">
            <CharacterCard
              :character="c"
              :eager="i < 4"
              :show-moderation="isMine"
              :can-edit="isMine"
              @select="openDetail"
              @like="charStore.toggleLike"
              @edit="openEdit"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.bar {
  flex-shrink: 0;
  height: calc(var(--header-h) + var(--safe-top));
  padding: var(--safe-top) 16px 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.bar-spacer {
  flex: 1;
}

.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--c-text-2);
}

.scroll {
  flex: 1;
  min-height: 0;
  padding: 0 16px calc(32px + var(--safe-bottom));
}

.frame {
  max-width: var(--content-max);
  margin: 0 auto;
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 0 26px;
  text-align: center;
}

.ava {
  width: 92px;
  height: 92px;
  margin-bottom: 10px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  background: var(--c-s2);
  color: var(--c-text);
  box-shadow:
    0 0 0 5px var(--c-bg),
    0 0 0 6px var(--c-accent-line);
}

.handle {
  max-width: 100%;
  font-size: 32px;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.role {
  font-size: 13px;
  color: var(--c-text-3);
  font-weight: 600;
}

.facts {
  margin-top: 12px;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  height: 36px;
  padding: 0 16px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  font-size: 13px;
  color: var(--c-text-2);
}

.fact {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.fact strong {
  color: var(--c-text);
  font-weight: 800;
}

.like {
  color: var(--c-like);
}

.dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--c-text-3);
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 12px;
}

.cell {
  aspect-ratio: 1 / 1.38;
  content-visibility: auto;
  contain-intrinsic-size: 160px 220px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 20px;
  text-align: center;
  color: var(--c-text-2);
  font-size: 14px;
}
</style>
