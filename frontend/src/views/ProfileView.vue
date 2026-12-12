<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import {
  getSettingsInfo,
  getAuthorProfile,
  updateProfile,
} from "@/api/userApi";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "@/composables/useToast";
import type { Character } from "@/types";
import BackButton from "@/components/BackButton.vue";
import CharacterCard from "@/components/CharacterCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const userStore = useUserStore();
const charStore = useCharactersStore();
const route = useRoute();
const router = useRouter();
const { showToast } = useToast();

const profileData = ref<{ id?: number; username: string | null } | null>(null);
const profileCharacters = ref<Character[]>([]);
const isEditing = ref(false);
const editName = ref("");
const isLoading = ref(true);

const targetId = Number(route.params.id);
const isMyProfile = computed(() => targetId === userStore.currentUser?.id);

const openDetail = (id: number) => {
  router.push({ name: "character-detail", params: { id } });
};

const openEdit = (id: number) => {
  router.push({ name: "character-edit", params: { id } });
};

onMounted(async () => {
  try {
    if (!userStore.currentUser) {
      await userStore.fetchUser();
    }

    if (isMyProfile.value) {
      const data = await getSettingsInfo();
      profileData.value = data.user;
      profileCharacters.value = data.my_characters;
      editName.value = data.user.username || "";
    } else {
      const data = await getAuthorProfile(targetId);
      profileData.value = data.user;
      profileCharacters.value = data.characters;
    }

    profileCharacters.value.forEach((c) => charStore.cacheCharacter(c));
  } catch {
    showToast("Профиль не найден", "error");
    router.back();
  } finally {
    isLoading.value = false;
  }
});

const saveName = async () => {
  if (
    !isMyProfile.value ||
    !profileData.value ||
    !editName.value.trim() ||
    editName.value.trim() === profileData.value.username
  ) {
    isEditing.value = false;
    return;
  }
  try {
    await updateProfile(editName.value.trim());
    profileData.value.username = editName.value.trim();
    await userStore.fetchUser(true);
    isEditing.value = false;
    showToast("Никнейм обновлён", "success");
  } catch (e: unknown) {
    const msg =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось обновить никнейм";
    showToast(msg, "error");
  }
};
</script>

<template>
  <div class="profile-page">
    <header class="top-bar">
      <div class="top-bar-inner">
        <BackButton @click="router.back()" />
        <h1 class="page-title">
          {{ isMyProfile ? "Мой аккаунт" : "Профиль автора" }}
        </h1>
        <div class="spacer"></div>
      </div>
    </header>

    <div v-if="isLoading" class="loader">
      <div class="spinner"></div>
    </div>

    <div v-else-if="profileData" class="profile-scroll-area">
      <div class="profile-body">
        <section class="user-hero">
          <div class="main-avatar">
            {{ profileData.username?.[0]?.toUpperCase() || "?" }}
          </div>

          <div class="name-section">
            <button
              v-if="!isEditing"
              type="button"
              class="name-display"
              :class="{ clickable: isMyProfile }"
              @click="isMyProfile && (isEditing = true)"
            >
              <span class="user-handle">
                @{{ profileData.username || "user" }}
              </span>
              <AppIcon v-if="isMyProfile" name="edit" :size="14" />
            </button>

            <div v-else class="name-edit-field">
              <input
                v-model="editName"
                maxlength="20"
                autofocus
                @blur="saveName"
                @keyup.enter="saveName"
              />
            </div>
          </div>

          <div class="stats-container">
            <div v-if="isMyProfile" class="stat-item">
              <span class="val">
                <span>{{ userStore.balance }}</span>
                <CurrencyMark :size="16" />
              </span>
              <span class="lab">Баланс</span>
            </div>
            <div v-if="isMyProfile" class="vertical-divider"></div>
            <div class="stat-item">
              <span class="val">{{ profileCharacters.length }}</span>
              <span class="lab">Персонажей</span>
            </div>
          </div>
        </section>

        <section class="characters-section">
          <h2 class="section-title">Герои автора</h2>

          <div v-if="profileCharacters.length === 0" class="empty-state">
            Нет созданных персонажей
          </div>

          <div v-else class="chars-grid">
            <div v-for="c in profileCharacters" :key="c.id" class="grid-cell">
              <CharacterCard
                :character="c"
                :show-moderation="isMyProfile"
                :can-edit="isMyProfile"
                @select="openDetail"
                @like="charStore.toggleLike"
                @edit="openEdit"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-page {
  position: relative;
  z-index: 1;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.top-bar {
  flex-shrink: 0;
  padding-top: env(safe-area-inset-top);
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border-subtle);
}

.top-bar-inner {
  height: var(--header-height);
  padding: 0 16px;
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-title {
  font-size: 16px;
  font-weight: 800;
}

.spacer {
  width: 36px;
}

.profile-scroll-area {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 20px 14px calc(36px + env(safe-area-inset-bottom));
}

.profile-body {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.user-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 16px;
  border-radius: var(--radius-xl);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-card);
}

.main-avatar {
  width: 82px;
  height: 82px;
  background: var(--accent-gradient);
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34px;
  font-weight: 900;
  color: var(--text-on-accent);
  margin-bottom: 12px;
  box-shadow: 0 10px 24px var(--accent-glow);
}

.name-display {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  cursor: default;
}

.name-display.clickable {
  cursor: pointer;
}

.user-handle {
  font-size: 21px;
  font-weight: 800;
}

.name-edit-field input {
  background: var(--bg-surface);
  border: 1.5px solid var(--accent-primary);
  border-radius: var(--radius-md);
  padding: 7px 12px;
  color: var(--text-primary);
  text-align: center;
  font-size: 17px;
  outline: none;
}

.stats-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  margin-top: 16px;
  padding: 10px 22px;
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.val {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 18px;
  font-weight: 900;
}

.lab {
  font-size: 11px;
  color: var(--text-secondary);
  font-weight: 600;
  margin-top: 2px;
}

.vertical-divider {
  width: 1px;
  height: 24px;
  background: var(--border-subtle);
}

.section-title {
  font-size: 12px;
  font-weight: 800;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.7px;
  margin-bottom: 12px;
}

.empty-state {
  color: var(--text-secondary);
  font-size: 14px;
}

.chars-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (min-width: 640px) {
  .chars-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 900px) {
  .chars-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.grid-cell {
  height: 244px;
}

.loader {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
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
