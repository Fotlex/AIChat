<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useUserStore } from "@/store/user";
import {
  getSettingsInfo,
  getAuthorProfile,
  updateProfile,
} from "@/api/userApi";
import { useRoute, useRouter } from "vue-router";

const userStore = useUserStore();
const route = useRoute();
const router = useRouter();

const profileData = ref<any>(null);
const profileCharacters = ref<any[]>([]);
const isEditing = ref(false);
const editName = ref("");
const isLoading = ref(true);

const targetId = Number(route.params.id);
const isMyProfile = computed(() => targetId === userStore.currentUser?.id);

const handleCharClick = (c: any) => {
  router.push({ name: "character-detail", params: { id: c.id } });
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
      editName.value = data.user.username;
    } else {
      const data = await getAuthorProfile(targetId);
      profileData.value = data.user;
      profileCharacters.value = data.characters;
    }
  } catch (e) {
    console.error("Профиль не найден", e);
  } finally {
    isLoading.value = false;
  }
});

const saveName = async () => {
  if (
    !isMyProfile.value ||
    !editName.value.trim() ||
    editName.value === profileData.value.username
  ) {
    isEditing.value = false;
    return;
  }
  try {
    await updateProfile(editName.value);
    profileData.value.username = editName.value;
    await userStore.fetchUser();
    isEditing.value = false;
  } catch (e: any) {
    alert(e.response?.data?.error || "Ошибка");
  }
};
</script>

<template>
  <div class="profile-page">
    <div class="cosmic-backdrop" aria-hidden="true"></div>

    <header class="top-bar">
      <div class="top-bar-inner">
        <BackButton @click="router.back()" />
        <h1 class="page-title">
          {{ isMyProfile ? "Мой аккаунт" : "Профиль автора" }}
        </h1>
        <div class="spacer"></div>
      </div>
    </header>

    <div v-if="isLoading" class="loader"><div class="spinner"></div></div>

    <div v-else-if="profileData" class="profile-scroll-area">
      <section class="user-hero">
        <div class="main-avatar">
          {{ profileData.username?.[0]?.toUpperCase() || "?" }}
        </div>

        <div class="name-section">
          <div
            v-if="!isEditing"
            class="name-display"
            :class="{ clickable: isMyProfile }"
            @click="isMyProfile && (isEditing = true)"
          >
            <span class="user-handle">@{{ profileData.username }}</span>
            <span v-if="isMyProfile" class="edit-hint">
              Нажмите, чтобы изменить
            </span>
          </div>

          <div v-else-if="isMyProfile" class="name-edit-field">
            <input
              v-model="editName"
              @blur="saveName"
              @keyup.enter="saveName"
              maxlength="20"
              autofocus
            />
          </div>
        </div>

        <div class="stats-container">
          <div class="stat-item" v-if="isMyProfile">
            <span class="val">{{ userStore.balance }}</span>
            <span class="lab">Кристаллов 💎</span>
          </div>
          <div class="vertical-divider" v-if="isMyProfile"></div>
          <div class="stat-item">
            <span class="val">{{ profileCharacters.length }}</span>
            <span class="lab">Персонажей 🎭</span>
          </div>
        </div>
      </section>

      <section class="characters-section">
        <h2 class="section-title">Герои автора</h2>
        <div v-if="profileCharacters.length === 0" class="empty-state">
          Нет созданных персонажей
        </div>
        <div v-else class="compact-grid">
          <div
            v-for="c in profileCharacters"
            :key="c.id"
            class="mini-icon-card"
            @click="handleCharClick(c)"
          >
            <div class="icon-img-box">
              <img
                :src="c.photo || '/default-avatar.png'"
                :alt="c.name"
                loading="lazy"
              />
              <span
                v-if="
                  isMyProfile &&
                  c.moderation_status &&
                  c.moderation_status !== 'approved'
                "
                class="mini-status-badge"
              >
                {{
                  c.moderation_status === "pending"
                    ? "⏳"
                    : c.moderation_status === "rejected"
                      ? "❌"
                      : "🔒"
                }}
              </span>
            </div>
            <span class="tiny-name">{{ c.name }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.profile-page {
  position: relative;
  height: 100vh;
  height: 100dvh;
  background: var(--bg-base);
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.top-bar {
  position: relative;
  z-index: 20;
  padding-top: env(safe-area-inset-top);
  background: var(--bg-chrome);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-subtle);
}

.top-bar-inner {
  height: var(--header-height);
  padding: 0 16px;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.back-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.page-title {
  font-size: 17px;
  font-weight: 800;
}

.spacer {
  width: 36px;
}

.profile-scroll-area {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  padding-bottom: calc(36px + env(safe-area-inset-bottom));
}

.user-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px 12px;
}

.main-avatar {
  width: 96px;
  height: 96px;
  background: var(--accent-gradient);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  font-weight: 900;
  color: #fff;
  margin-bottom: 16px;
  box-shadow: 0 10px 28px var(--accent-glow);
}

.name-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.name-display.clickable {
  cursor: pointer;
}
.user-handle {
  font-size: 24px;
  font-weight: 800;
}
.edit-hint {
  font-size: 12px;
  color: var(--text-muted);
}

.name-edit-field input {
  background: var(--bg-surface);
  border: 2px solid var(--accent-primary);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  color: var(--text-primary);
  text-align: center;
  font-size: 18px;
  outline: none;
}

.stats-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
  margin-top: 20px;
  background: var(--bg-surface);
  padding: 14px 28px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.val {
  font-size: 19px;
  font-weight: 800;
}
.lab {
  font-size: 11px;
  color: var(--text-secondary);
  text-transform: uppercase;
  margin-top: 3px;
}
.vertical-divider {
  width: 1px;
  height: 28px;
  background: var(--border-subtle);
}

.characters-section {
  padding: 18px 16px;
}
.section-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.7px;
  margin-bottom: 14px;
}
.empty-state {
  color: var(--text-secondary);
  font-size: 14px;
}
.compact-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.mini-icon-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.icon-img-box {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border-radius: var(--radius-md);
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}
.icon-img-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mini-status-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  background: rgba(12, 10, 22, 0.78);
  border-radius: 8px;
  padding: 2px 5px;
  font-size: 11px;
  line-height: 1.2;
}
.tiny-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
}

.loader {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  padding-top: 100px;
}
.spinner {
  width: 30px;
  height: 30px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
