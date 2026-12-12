<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCharactersStore } from "@/store/characters";
import { useUserStore } from "@/store/user";
import { useAuthStore } from "@/store/auth";
import { useTelegram } from "@/composables/useTelegram";
import { getCharacterById } from "@/api/charactersApi";
import { goBack } from "@/router/navigation";
import { formatCompactNumber, parseMessageSegments } from "@/utils/format";
import BackButton from "@/components/BackButton.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import PhotoLightbox from "@/components/ui/PhotoLightbox.vue";

const route = useRoute();
const router = useRouter();
const charStore = useCharactersStore();
const userStore = useUserStore();
const authStore = useAuthStore();
const { openLink, haptic } = useTelegram();

const charId = Number(route.params.id);
const isPhotoOpen = ref(false);
const loadFailed = ref(false);

const character = computed(() => {
  const c = charStore.getCachedCharacter(charId);
  return c ? { ...c } : null;
});

const isAuthor = computed(
  () =>
    Boolean(character.value?.author_id) &&
    character.value?.author_id === userStore.currentUser?.id,
);

const greetingSegments = computed(() =>
  parseMessageSegments(character.value?.greeting_message || ""),
);

const moderationNotice = computed(() => {
  const c = character.value;
  if (!isAuthor.value || !c?.moderation_status) return null;
  switch (c.moderation_status) {
    case "pending":
      return {
        cls: "warn",
        icon: "clock" as const,
        text: "На проверке — пока виден только вам.",
      };
    case "private":
      return {
        cls: "mute",
        icon: "lock" as const,
        text: "Приватный персонаж, доступен только вам.",
      };
    case "rejected":
      return {
        cls: "bad",
        icon: "x-circle" as const,
        text: c.moderation_comment
          ? `Отклонён: ${c.moderation_comment}`
          : "Публикация отклонена модератором.",
      };
    default:
      return null;
  }
});

const shareUrl = computed(() => {
  const base = authStore.botUrl || import.meta.env.VITE_TELEGRAM_BOT_LINK;
  return base ? `${base}?startapp=char_${charId}` : "";
});

onMounted(async () => {
  const cached = charStore.getCachedCharacter(charId);
  const needsFresh =
    !cached ||
    (cached.author_id === userStore.currentUser?.id &&
      cached.moderation_status === "pending");

  if (!needsFresh) return;

  try {
    const fresh = await getCharacterById(charId);
    charStore.cacheCharacter(fresh);
  } catch {
    if (!cached) loadFailed.value = true;
  }
});

const startChat = () => {
  haptic("medium");
  router.push({ name: "chat", params: { id: charId } });
};

const editCharacter = () =>
  router.push({ name: "character-edit", params: { id: charId } });

const openAuthor = () => {
  const id = character.value?.author_id;
  if (id) router.push({ name: "profile", params: { id } });
};

const share = () => {
  const c = character.value;
  if (!c || !shareUrl.value) return;
  const text = `${c.name} — ${c.tagline}`;
  openLink(
    `https://t.me/share/url?url=${encodeURIComponent(shareUrl.value)}&text=${encodeURIComponent(text)}`,
  );
};
</script>

<template>
  <div class="detail page-in">
    <div class="top-bar">
      <BackButton glass @click="goBack(router)" />
      <div class="top-right">
        <button
          v-if="shareUrl && character"
          type="button"
          class="icon-btn glass"
          aria-label="Поделиться"
          @click="share"
        >
          <AppIcon name="share" :size="18" />
        </button>
        <button
          v-if="character"
          type="button"
          class="icon-btn glass like"
          :class="{ 'is-liked': character.is_favorite }"
          :aria-pressed="character.is_favorite"
          aria-label="В избранное"
          @click="charStore.toggleLike(charId)"
        >
          <AppIcon
            :name="character.is_favorite ? 'heart-filled' : 'heart'"
            :size="19"
          />
        </button>
      </div>
    </div>

    <div v-if="loadFailed" class="center-state">
      <p>Персонаж не найден или скрыт</p>
      <button type="button" class="btn btn-soft" @click="router.replace('/')">
        В ленту
      </button>
    </div>

    <div v-else-if="!character" class="center-state">
      <div class="spinner"></div>
    </div>

    <template v-else>
      <div class="scroll scroll-y">
        <article class="layout">
          <figure class="hero" @click="isPhotoOpen = true">
            <img
              :src="character.photo || '/default-avatar.png'"
              :alt="character.name"
              decoding="async"
              fetchpriority="high"
            />
            <div class="hero-fade" aria-hidden="true"></div>
          </figure>

          <div class="info">
            <div class="facts">
              <span class="fact">
                <AppIcon name="heart-filled" :size="12" />
                {{ formatCompactNumber(character.likes_count) }}
              </span>
              <span class="fact">
                {{ character.gender === "M" ? "Парень" : "Девушка" }}
              </span>
              <span v-if="character.chat_id" class="fact accent">
                <AppIcon name="message" :size="12" />
                Есть диалог
              </span>
            </div>

            <h1 class="name display">{{ character.name }}</h1>
            <p v-if="character.tagline" class="tagline">
              {{ character.tagline }}
            </p>

            <button
              type="button"
              class="author"
              :disabled="!character.author_id"
              @click="openAuthor"
            >
              <span class="author-ava">
                {{ (character.author_name || "A")[0]?.toUpperCase() }}
              </span>
              <span class="author-text">
                <span class="eyebrow">Автор</span>
                <span class="author-name">
                  @{{ character.author_name || "AIChat" }}
                </span>
              </span>
              <AppIcon
                v-if="character.author_id"
                name="chevron-right"
                :size="16"
                class="author-chev"
              />
            </button>

            <div
              v-if="moderationNotice"
              class="notice"
              :class="moderationNotice.cls"
            >
              <AppIcon :name="moderationNotice.icon" :size="16" />
              <span>{{ moderationNotice.text }}</span>
            </div>

            <section v-if="character.greeting_message" class="block">
              <div class="eyebrow">Первая реплика</div>
              <div class="greeting">
                <AppIcon name="quote" :size="18" class="greeting-ico" />
                <p>
                  <template v-for="(seg, i) in greetingSegments" :key="i">
                    <em v-if="seg.type === 'action'" class="act">{{
                      seg.text
                    }}</em>
                    <strong v-else-if="seg.type === 'bold'">{{
                      seg.text
                    }}</strong>
                    <span v-else>{{ seg.text }}</span>
                  </template>
                </p>
              </div>
            </section>

            <section class="block">
              <div class="eyebrow">История</div>
              <p class="story">
                {{
                  character.user_story ||
                  "Этот персонаж пока хранит свою историю в секрете."
                }}
              </p>
            </section>
          </div>
        </article>
      </div>

      <footer class="cta">
        <div class="cta-inner">
          <button
            v-if="isAuthor"
            type="button"
            class="btn btn-soft btn-lg edit-btn"
            aria-label="Редактировать"
            @click="editCharacter"
          >
            <AppIcon name="edit" :size="18" />
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg main-btn"
            @click="startChat"
          >
            <AppIcon name="message" :size="19" />
            {{ character.chat_id ? "Продолжить диалог" : "Начать диалог" }}
          </button>
        </div>
      </footer>

      <PhotoLightbox
        :open="isPhotoOpen"
        :src="character.photo || '/default-avatar.png'"
        :alt="character.name"
        :caption="character.name"
        @close="isPhotoOpen = false"
      />
    </template>
  </div>
</template>

<style scoped>
.detail {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.top-bar {
  position: absolute;
  z-index: 5;
  top: calc(var(--safe-top) + 10px);
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}

.top-bar > *,
.top-right > * {
  pointer-events: auto;
}

.top-right {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.like.is-liked {
  color: var(--c-like);
}

.like.is-liked :deep(svg) {
  animation: pop 0.34s var(--ease-spring);
}

.center-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--c-text-2);
}

.scroll {
  height: 100%;
  padding-bottom: calc(110px + var(--safe-bottom));
}

.layout {
  max-width: 1040px;
  margin: 0 auto;
}

.hero {
  position: relative;
  height: min(64vh, 128vw);
  overflow: hidden;
  background: var(--c-s2);
  cursor: zoom-in;
}

.hero img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 46%;
  background: linear-gradient(180deg, transparent 0%, var(--c-bg) 100%);
}

.info {
  position: relative;
  z-index: 1;
  margin-top: -72px;
  padding: 0 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fact {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: var(--r-pill);
  background: var(--c-s2);
  border: 1px solid var(--c-line);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-text-2);
}

.fact.accent {
  color: var(--c-accent);
  border-color: var(--c-accent-line);
  background: var(--c-accent-soft);
}

.name {
  font-size: 40px;
  line-height: 1.02;
  margin-top: -4px;
  overflow-wrap: anywhere;
}

.tagline {
  font-size: 15.5px;
  line-height: 1.45;
  color: var(--c-text-2);
  margin-top: -6px;
}

.author {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 8px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  align-self: flex-start;
  text-align: left;
}

.author:disabled {
  cursor: default;
}

.author-ava {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-s3);
  font-weight: 800;
  font-size: 13px;
}

.author-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.author-text .eyebrow {
  font-size: 9.5px;
}

.author-name {
  font-size: 13.5px;
  font-weight: 700;
}

.author-chev {
  color: var(--c-text-3);
}

.notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--r-md);
  font-size: 13px;
  line-height: 1.45;
}

.notice.warn {
  background: var(--c-warn-soft);
  color: var(--c-warn);
}
.notice.bad {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}
.notice.mute {
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  color: var(--c-text-2);
}

.block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}

.greeting {
  display: flex;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--r-lg);
  border-top-left-radius: 6px;
  background: var(--msg-ai-bg);
  border: 1px solid var(--c-line);
  font-family: var(--chat-font);
  font-size: var(--chat-size);
  line-height: var(--chat-line);
  white-space: pre-wrap;
}

.greeting-ico {
  color: var(--c-accent);
  margin-top: 2px;
}

.act {
  color: var(--msg-action);
}

.story {
  font-size: 15px;
  line-height: 1.65;
  color: var(--c-text-2);
  white-space: pre-wrap;
  user-select: text;
  -webkit-user-select: text;
}

.cta {
  position: absolute;
  z-index: 4;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 28px 16px calc(14px + var(--safe-bottom));
  background: linear-gradient(180deg, transparent 0%, var(--c-bg) 38%);
  pointer-events: none;
}

.cta-inner {
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  gap: 10px;
  pointer-events: auto;
}

.edit-btn {
  width: 54px;
  padding: 0;
  flex-shrink: 0;
}

.main-btn {
  flex: 1;
}

@media (min-width: 860px) {
  .scroll {
    padding: calc(var(--safe-top) + 72px) 32px 120px;
  }

  .layout {
    display: grid;
    grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
    gap: 40px;
    align-items: start;
  }

  .hero {
    position: sticky;
    top: 0;
    height: auto;
    aspect-ratio: 4 / 5;
    border-radius: var(--r-xl);
  }

  .hero-fade {
    display: none;
  }

  .info {
    margin-top: 0;
    padding: 8px 0 0;
  }

  .name {
    font-size: 52px;
  }

  .cta-inner {
    max-width: 1040px;
    justify-content: flex-end;
  }

  .main-btn {
    flex: 0 0 320px;
  }
}
</style>
