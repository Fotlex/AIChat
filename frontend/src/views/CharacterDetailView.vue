<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCharactersStore } from "@/store/characters";
import { useUserStore } from "@/store/user";
import { getCharacterById } from "@/api/charactersApi";
import type { Character } from "@/types";

const route = useRoute();
const router = useRouter();
const charStore = useCharactersStore();
const userStore = useUserStore();
const charId = Number(route.params.id);

const character = ref<Character | null>(null);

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
        text: "⏳ Персонаж на модерации. Пока он виден только вам.",
        cls: "pending",
      };
    case "private":
      return {
        text: "🔒 Приватный персонаж. Виден только вам.",
        cls: "private",
      };
    case "rejected":
      return {
        text: character.value.moderation_comment
          ? `❌ Публикация отклонена: ${character.value.moderation_comment}`
          : "❌ Публикация отклонена модератором. Персонаж доступен только вам.",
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

const openAuthor = () => {
  const id = character.value?.author_id || 0;
  router.push({ name: "profile", params: { id } });
};
</script>

<template>
  <div class="preview-page">
    <div class="cosmic-backdrop" aria-hidden="true"></div>

    <header class="floating-header">
      <div class="floating-header-inner">
        <button class="back-btn" @click="router.back()" aria-label="Назад">
          <i-local-arrow-left />
        </button>

        <button
          v-if="character"
          class="like-pill"
          :class="{ active: character.is_favorite }"
          @click="charStore.toggleLike(character.id)"
        >
          <i-local-heart class="heart-icon" />
          <span>{{ character.likes_count }}</span>
        </button>
      </div>
    </header>

    <div v-if="character" class="preview-body">
      <div class="hero-section">
        <img
          :src="character.photo || '/default-avatar.png'"
          :alt="character.name"
          class="hero-image"
        />
        <div class="hero-overlay"></div>
      </div>

      <div class="content-section">
        <div class="main-info">
          <h1 class="character-name">{{ character.name }}</h1>
          <div class="divider-line"></div>

          <div
            v-if="moderationBanner"
            :class="['moderation-banner', moderationBanner.cls]"
          >
            {{ moderationBanner.text }}
          </div>

          <div class="description-scroll">
            <p class="tagline">
              {{
                character.user_story ||
                character.tagline ||
                "Этот персонаж пока не рассказал свою историю..."
              }}
            </p>
          </div>
        </div>

        <footer class="footer-actions">
          <div class="author-info" @click="openAuthor">
            <span class="created-by">Создатель:</span>
            <span class="author-name"
              >@{{ character.author_name || "Система" }}</span
            >
          </div>

          <button class="btn-primary" @click="startChat">Начать чат →</button>
        </footer>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-page {
  position: relative;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  background: var(--bg-base);
  color: var(--text-primary);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.floating-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  padding-top: env(safe-area-inset-top);
  z-index: 20;
  pointer-events: none;
}

.floating-header-inner {
  height: var(--header-height);
  padding: 0 16px;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.back-btn,
.like-pill {
  pointer-events: auto;
  height: 36px;
  border-radius: var(--radius-pill);
  background: var(--bg-chrome);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.back-btn {
  width: 36px;
}

.like-pill {
  padding: 0 12px;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
}

.heart-icon {
  width: 14px;
  height: 14px;
  fill: transparent;
  stroke: currentColor;
  stroke-width: 2px;
}
.like-pill.active .heart-icon {
  fill: #ff4d6d;
  stroke: #ff4d6d;
}

.preview-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.hero-section {
  position: relative;
  height: 44vh;
  flex-shrink: 0;
  width: 100%;
}

.hero-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgba(11, 10, 20, 0.25) 0%,
    rgba(11, 10, 20, 0.4) 55%,
    var(--bg-base) 100%
  );
}

.content-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 20px;
  margin-top: -24px;
  position: relative;
  z-index: 5;
}

.main-info {
  text-align: center;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.character-name {
  font-size: 30px;
  font-weight: 900;
  letter-spacing: -0.6px;
  margin-bottom: 12px;
}

.divider-line {
  width: 44px;
  height: 4px;
  background: var(--accent-gradient);
  border-radius: 2px;
  margin: 0 auto 18px;
}

.description-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 0 6px;
}

.tagline {
  font-size: 16px;
  line-height: 1.55;
  color: var(--text-secondary);
}

.footer-actions {
  flex-shrink: 0;
  padding: 16px 0 calc(20px + env(safe-area-inset-bottom));
}

.author-info {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
  cursor: pointer;
}

.created-by {
  font-size: 13px;
  color: var(--text-muted);
}

.author-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--accent-primary);
}

.btn-primary {
  width: 100%;
  padding: 16px;
  border-radius: var(--radius-lg);
  border: none;
  background: var(--accent-gradient);
  color: #fff;
  font-size: 16px;
  font-weight: 800;
  box-shadow: 0 8px 22px var(--accent-glow);
  cursor: pointer;
  transition: transform 0.12s ease;
}

.btn-primary:active {
  transform: scale(0.98);
}

.moderation-banner {
  margin: 0 auto 14px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
  line-height: 1.4;
}
.moderation-banner.pending {
  background: rgba(217, 119, 6, 0.18);
  border: 1px solid rgba(217, 119, 6, 0.45);
  color: #fcd34d;
}
.moderation-banner.private {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}
.moderation-banner.rejected {
  background: rgba(220, 38, 38, 0.18);
  border: 1px solid rgba(220, 38, 38, 0.45);
  color: #fca5a5;
}
</style>
