<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCharactersStore } from "@/store/characters";
import { useUserStore } from "@/store/user";
import { getCharacterById } from "@/api/charactersApi";
import type { Character } from "@/types";
import BackButton from "@/components/BackButton.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import PhotoLightbox from "@/components/ui/PhotoLightbox.vue";
import { formatCompactNumber } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const charStore = useCharactersStore();
const userStore = useUserStore();
const charId = Number(route.params.id);

const character = ref<Character | null>(null);
const isPhotoOpen = ref(false);

const isAuthor = computed(
  () =>
    Boolean(character.value) &&
    character.value?.author_id === userStore.currentUser?.id,
);

const moderationBanner = computed(() => {
  if (!isAuthor.value || !character.value?.moderation_status) return null;
  switch (character.value.moderation_status) {
    case "pending":
      return {
        text: "Персонаж на модерации. Пока его видите только вы.",
        cls: "pending",
      };
    case "private":
      return {
        text: "Приватный персонаж. Доступен только вам.",
        cls: "private",
      };
    case "rejected":
      return {
        text: character.value.moderation_comment
          ? `Отклонён: ${character.value.moderation_comment}`
          : "Публикация отклонена модератором. Персонаж доступен только вам.",
        cls: "rejected",
      };
    default:
      return null;
  }
});

onMounted(async () => {
  if (!userStore.currentUser) await userStore.fetchUser();

  const found = charStore.getCachedCharacter(charId);
  if (found) {
    character.value = found;
    if (
      found.author_id === userStore.currentUser?.id &&
      found.moderation_status === "pending"
    ) {
      getCharacterById(charId)
        .then((fresh) => {
          character.value = fresh;
          charStore.cacheCharacter(fresh);
        })
        .catch(() => {});
    }
  } else {
    try {
      const fetched = await getCharacterById(charId);
      character.value = fetched;
      charStore.cacheCharacter(fetched);
    } catch {
      router.back();
    }
  }
});

const startChat = () => {
  router.push({ name: "chat", params: { id: charId } });
};

const editCharacter = () => {
  router.push({ name: "character-edit", params: { id: charId } });
};

const openAuthor = () => {
  const id = character.value?.author_id || 0;
  router.push({ name: "profile", params: { id } });
};
</script>

<template>
  <div class="detail-page">
    <header class="detail-header">
      <div class="detail-header-inner">
        <BackButton @click="router.back()" />

        <div class="header-actions">
          <button
            v-if="isAuthor && character"
            type="button"
            class="pill-btn"
            @click="editCharacter"
          >
            <AppIcon name="edit" :size="15" />
            <span>Изменить</span>
          </button>

          <button
            v-if="character"
            type="button"
            class="pill-btn like-pill"
            :class="{ active: character.is_favorite }"
            @click="charStore.toggleLike(character.id)"
          >
            <AppIcon
              :name="character.is_favorite ? 'heart-filled' : 'heart'"
              :size="15"
              class="heart-ico"
            />
            <span>{{ formatCompactNumber(character.likes_count) }}</span>
          </button>
        </div>
      </div>
    </header>

    <div v-if="!character" class="loading-box">
      <div class="spinner"></div>
    </div>

    <div v-else class="detail-scroll">
      <div class="detail-grid">
        <div class="portrait-col">
          <button
            type="button"
            class="portrait-frame"
            aria-label="Открыть фото полностью"
            @click="isPhotoOpen = true"
          >
            <img
              :src="character.photo || '/default-avatar.png'"
              :alt="character.name"
              class="portrait-img"
            />
            <div class="portrait-badge">
              {{ character.gender === "M" ? "Парень" : "Девушка" }}
            </div>
          </button>
        </div>

        <div class="info-col">
          <div class="identity-block">
            <h1 class="character-name">{{ character.name }}</h1>
            <button type="button" class="author-chip" @click="openAuthor">
              <span>Автор: @{{ character.author_name || "Система" }}</span>
              <AppIcon name="chevron-right" :size="13" />
            </button>
          </div>

          <div
            v-if="moderationBanner"
            :class="['moderation-banner', moderationBanner.cls]"
          >
            {{ moderationBanner.text }}
          </div>

          <section class="story-card">
            <div class="block-label">История и образ</div>
            <p class="story-text">
              {{
                character.user_story ||
                character.tagline ||
                "Этот персонаж пока не рассказал свою историю..."
              }}
            </p>
          </section>

          <section v-if="character.greeting_message" class="greeting-card">
            <div class="block-label">Первая фраза</div>
            <p class="greeting-bubble">«{{ character.greeting_message }}»</p>
          </section>
        </div>
      </div>
    </div>

    <footer v-if="character" class="sticky-cta">
      <div class="sticky-cta-inner">
        <button
          v-if="isAuthor"
          type="button"
          class="btn-secondary"
          @click="editCharacter"
        >
          <AppIcon name="edit" :size="17" />
        </button>
        <button type="button" class="btn-primary" @click="startChat">
          <AppIcon name="message" :size="18" />
          <span>{{
            character.chat_id ? "Продолжить диалог" : "Начать диалог"
          }}</span>
        </button>
      </div>
    </footer>

    <PhotoLightbox
      v-if="character"
      :open="isPhotoOpen"
      :src="character.photo || '/default-avatar.png'"
      :alt="character.name"
      :caption="character.name"
      @close="isPhotoOpen = false"
    />
  </div>
</template>

<style scoped>
.detail-page {
  position: relative;
  z-index: 1;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.detail-header {
  flex-shrink: 0;
  padding-top: env(safe-area-inset-top);
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border-subtle);
}

.detail-header-inner {
  height: var(--header-height);
  max-width: 960px;
  margin: 0 auto;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pill-btn {
  height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.like-pill.active .heart-ico {
  color: #fb5678;
}

.detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 16px 16px 24px;
}

.detail-grid {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

@media (min-width: 760px) {
  .detail-grid {
    display: grid;
    grid-template-columns: 320px 1fr;
    align-items: start;
    gap: 24px;
  }
}

.portrait-frame {
  position: relative;
  display: block;
  width: 100%;
  max-width: 340px;
  aspect-ratio: 4 / 5;
  margin: 0 auto;
  border-radius: var(--radius-xl);
  overflow: hidden;
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-card);
  padding: 0;
  cursor: zoom-in;
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.portrait-badge {
  position: absolute;
  left: 12px;
  bottom: 12px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: rgba(10, 11, 15, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.info-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.identity-block {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.character-name {
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.6px;
  line-height: 1.12;
}

.author-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--accent-primary);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.moderation-banner {
  padding: 10px 13px;
  border-radius: var(--radius-md);
  font-size: 13px;
  line-height: 1.4;
}
.moderation-banner.pending {
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: var(--warning);
}
.moderation-banner.private {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}
.moderation-banner.rejected {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: var(--danger);
}

.story-card,
.greeting-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 14px;
  box-shadow: var(--shadow-card);
}

.block-label {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.story-text {
  font-size: 14.5px;
  line-height: 1.55;
  color: var(--text-secondary);
  white-space: pre-wrap;
}

.greeting-bubble {
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-primary);
  font-style: italic;
}

.sticky-cta {
  flex-shrink: 0;
  background: var(--bg-chrome);
  border-top: 1px solid var(--border-subtle);
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
}

.sticky-cta-inner {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  gap: 10px;
}

.btn-secondary {
  width: 52px;
  height: 50px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-primary {
  flex: 1;
  height: 50px;
  border-radius: var(--radius-lg);
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-size: 15.5px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 20px var(--accent-glow);
  cursor: pointer;
}

.loading-box {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--border-strong);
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
