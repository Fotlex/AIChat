<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useUserStore } from "@/store/user";
import { useAuthStore } from "@/store/auth";
import { THEME_META, usePreferencesStore } from "@/store/preferences";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import router from "@/router";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import PromoModal from "@/components/ui/PromoModal.vue";

const userStore = useUserStore();
const authStore = useAuthStore();
const prefs = usePreferencesStore();
const { openLink } = useTelegram();
const { showToast } = useToast();

const isModelsExpanded = ref(false);
const isPromoOpen = ref(false);
const copyStatus = ref("Скопировать");

const isLoading = computed(() => !userStore.isSettingsLoaded);

const referralLink = computed(() => {
  const base = import.meta.env.VITE_TELEGRAM_BOT_LINK || authStore.botUrl;
  const userId = userStore.currentUser?.id;
  return userId && base ? `${base}?startapp=ref_${userId}` : "";
});

const copyToClipboard = async () => {
  if (!referralLink.value) return;
  try {
    await navigator.clipboard.writeText(referralLink.value);
    copyStatus.value = "Готово";
    showToast("Реферальная ссылка скопирована", "success");
    setTimeout(() => {
      copyStatus.value = "Скопировать";
    }, 2000);
  } catch {
    showToast("Не удалось скопировать", "error");
  }
};

const shareReferralLink = () => {
  if (!referralLink.value) return;
  const baseUrl = "https://t.me/share/url";
  const urlParam = `url=${encodeURIComponent(referralLink.value)}`;
  const textParam = `text=${encodeURIComponent("Присоединяйся к AIChat по моей ссылке!")}`;
  openLink(`${baseUrl}?${urlParam}&${textParam}`);
};

onMounted(() => {
  userStore.loadSettingsInfo();
  authStore.fetchWebConfig();
});

const handleModelChange = async (id: number) => {
  const ok = await userStore.selectLlm(id);
  if (ok) isModelsExpanded.value = false;
};

const openProfile = () => {
  const id = userStore.currentUser?.id;
  if (id) {
    router.push({ name: "profile", params: { id } });
  }
};

const logout = async () => {
  await authStore.logout();
  userStore.currentUser = null;
  userStore.isSettingsLoaded = false;
  router.push("/login");
};
</script>

<template>
  <div class="settings-container">
    <div v-if="isLoading" class="loading-state">
      <div class="spinner"></div>
    </div>

    <div v-else class="settings-grid">
      <!-- Left column on desktop -->
      <div class="settings-col">
        <section class="settings-group">
          <div class="group-title">Аккаунт</div>
          <button type="button" class="profile-card" @click="openProfile">
            <div class="avatar-circle">
              {{ userStore.currentUser?.username?.[0]?.toUpperCase() || "?" }}
            </div>
            <div class="profile-main">
              <div class="username">
                @{{ userStore.currentUser?.username || "user" }}
              </div>
              <div class="sub-link">
                <span>Открыть профиль и героев</span>
                <AppIcon name="chevron-right" :size="14" />
              </div>
            </div>
            <CurrencyBadge :amount="userStore.balance" />
          </button>
        </section>

        <section class="settings-group">
          <div class="group-title">Награды и промокоды</div>
          <div class="quick-bento">
            <button
              type="button"
              class="bento-tile"
              :class="{ highlight: userStore.canClaimBonus }"
              :disabled="!userStore.canClaimBonus"
              @click="userStore.claimDailyBonus"
            >
              <AppIcon name="gift" :size="18" class="tile-ico" />
              <div class="tile-title">Ежедневный бонус</div>
              <div class="tile-sub">
                {{
                  userStore.canClaimBonus ? "Забрать +100" : "Получено сегодня"
                }}
              </div>
            </button>

            <button
              type="button"
              class="bento-tile"
              @click="isPromoOpen = true"
            >
              <AppIcon name="ticket" :size="18" class="tile-ico" />
              <div class="tile-title">Промокод</div>
              <div class="tile-sub">
                {{
                  userStore.currentUser?.active_discount
                    ? `Скидка -${userStore.currentUser.active_discount.discount_percent}%`
                    : "Баланс или скидка"
                }}
              </div>
            </button>
          </div>
        </section>

        <section class="settings-group">
          <div class="group-title">Нейросеть по умолчанию</div>
          <div class="accordion" :class="{ 'is-open': isModelsExpanded }">
            <button
              type="button"
              class="accordion-header"
              @click="isModelsExpanded = !isModelsExpanded"
            >
              <div class="current-selection">
                <AppIcon name="cpu" :size="17" class="model-ico" />
                <span class="model-display-name">
                  {{ userStore.activeLlm?.name || "Не выбрана" }}
                </span>
              </div>
              <AppIcon
                name="chevron-down"
                :size="16"
                class="chevron"
                :class="{ rotated: isModelsExpanded }"
              />
            </button>

            <div class="accordion-content">
              <div class="model-options">
                <button
                  v-for="llm in userStore.llms"
                  :key="llm.id"
                  type="button"
                  class="model-option-row"
                  :class="{
                    'is-selected':
                      userStore.currentUser?.preferred_llm_id === llm.id,
                  }"
                  @click="handleModelChange(llm.id)"
                >
                  <div class="option-info">
                    <div class="option-name">{{ llm.name }}</div>
                    <div class="option-price">
                      <span>{{ llm.cost_per_request }}</span>
                      <CurrencyMark :size="11" />
                      <span>за сообщение</span>
                    </div>
                  </div>
                  <AppIcon
                    v-if="userStore.currentUser?.preferred_llm_id === llm.id"
                    name="check"
                    :size="16"
                    class="option-check"
                  />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="settings-group">
          <div class="group-title">Реферальная программа</div>
          <div class="referral-card">
            <div class="ref-stats">
              <span class="ref-label">Приглашено друзей</span>
              <span class="ref-count">
                {{ userStore.currentUser?.referrals_count ?? 0 }}
              </span>
            </div>
            <input
              type="text"
              readonly
              :value="referralLink"
              class="ref-link-input"
              @click="(e) => (e.target as HTMLInputElement).select()"
            />
            <div class="ref-buttons">
              <button
                type="button"
                class="btn-action copy"
                @click="copyToClipboard"
              >
                <AppIcon name="copy" :size="14" />
                <span>{{ copyStatus }}</span>
              </button>
              <button
                type="button"
                class="btn-action share"
                @click="shareReferralLink"
              >
                <AppIcon name="share" :size="14" />
                <span>Поделиться</span>
              </button>
            </div>
            <p class="ref-hint">
              +100 <CurrencyMark :size="12" /> за каждого приглашённого друга
            </p>
          </div>
        </section>
      </div>

      <!-- Right column on desktop: Live Personalization -->
      <div class="settings-col">
        <section class="settings-group">
          <div class="group-title">Персонализация и стиль чата</div>
          <div class="prefs-card">
            <!-- Live Mini Chat Preview -->
            <div class="live-preview">
              <div class="preview-bubble ai">
                <em v-if="prefs.highlightActions" class="preview-action">
                  смотрит на тебя с улыбкой
                </em>
                <span v-else>*смотрит на тебя с улыбкой*</span>
                <span> Привет! Как тебе такая тема?</span>
              </div>
              <div class="preview-bubble user">Выглядит отлично!</div>
            </div>

            <div class="prefs-block">
              <span class="prefs-label">Тема интерфейса</span>
              <div class="theme-swatches">
                <button
                  v-for="t in THEME_META"
                  :key="t.id"
                  type="button"
                  class="theme-swatch"
                  :class="{ active: prefs.theme === t.id }"
                  @click="prefs.theme = t.id"
                >
                  <span
                    class="swatch-dot"
                    :style="{
                      background: t.bg,
                      borderColor: t.accent,
                    }"
                  >
                    <span
                      class="swatch-core"
                      :style="{ background: t.accent }"
                    ></span>
                  </span>
                  <span class="swatch-label">{{ t.label }}</span>
                </button>
              </div>
            </div>

            <div class="prefs-row">
              <span class="prefs-label">Шрифт диалогов</span>
              <div class="prefs-pills">
                <button
                  type="button"
                  :class="{ active: prefs.chatFont === 'system' }"
                  @click="prefs.chatFont = 'system'"
                >
                  Обычный
                </button>
                <button
                  type="button"
                  :class="{ active: prefs.chatFont === 'serif' }"
                  @click="prefs.chatFont = 'serif'"
                >
                  Книжный
                </button>
                <button
                  type="button"
                  :class="{ active: prefs.chatFont === 'mono' }"
                  @click="prefs.chatFont = 'mono'"
                >
                  Моно
                </button>
              </div>
            </div>

            <div class="prefs-row">
              <span class="prefs-label">Размер текста</span>
              <div class="prefs-pills">
                <button
                  type="button"
                  :class="{ active: prefs.chatFontSize === 'sm' }"
                  @click="prefs.chatFontSize = 'sm'"
                >
                  S
                </button>
                <button
                  type="button"
                  :class="{ active: prefs.chatFontSize === 'md' }"
                  @click="prefs.chatFontSize = 'md'"
                >
                  M
                </button>
                <button
                  type="button"
                  :class="{ active: prefs.chatFontSize === 'lg' }"
                  @click="prefs.chatFontSize = 'lg'"
                >
                  L
                </button>
              </div>
            </div>

            <label class="prefs-row clickable">
              <span class="prefs-label">Выделять *действия* курсивом</span>
              <input
                v-model="prefs.highlightActions"
                type="checkbox"
                class="mini-check"
              />
            </label>
          </div>
        </section>

        <section class="settings-group">
          <button type="button" class="btn-logout" @click="logout">
            <AppIcon name="logout" :size="16" />
            <span>Выйти из аккаунта</span>
          </button>
        </section>
      </div>
    </div>

    <PromoModal :open="isPromoOpen" @close="isPromoOpen = false" />
  </div>
</template>

<style scoped>
.settings-container {
  padding: 16px 14px 32px;
}

.settings-grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

@media (min-width: 840px) {
  .settings-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
    gap: 20px;
  }
}

.settings-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.settings-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-title {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.7px;
  padding-left: 2px;
}

.profile-card {
  width: 100%;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  box-shadow: var(--shadow-card);
}

.avatar-circle {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 900;
  flex-shrink: 0;
}

.profile-main {
  flex: 1;
  min-width: 0;
}

.username {
  font-size: 15.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  color: var(--accent-primary);
  font-weight: 700;
  margin-top: 2px;
}

.quick-bento {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.bento-tile {
  padding: 13px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-primary);
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 5px;
  cursor: pointer;
  box-shadow: var(--shadow-card);
}

.bento-tile:disabled {
  opacity: 0.65;
  cursor: default;
}

.bento-tile.highlight {
  border-color: var(--accent-primary);
  background: var(--accent-soft);
}

.tile-ico {
  color: var(--accent-primary);
}

.tile-title {
  font-size: 13.5px;
  font-weight: 800;
}

.tile-sub {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.accordion {
  background: var(--bg-elevated);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.accordion-header {
  width: 100%;
  padding: 14px 15px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
}

.current-selection {
  display: flex;
  align-items: center;
  gap: 8px;
}

.model-ico {
  color: var(--accent-primary);
}

.model-display-name {
  font-size: 14.5px;
  font-weight: 700;
}

.chevron {
  color: var(--text-muted);
  transition: transform 0.2s ease;
}
.chevron.rotated {
  transform: rotate(180deg);
}

.accordion-content {
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.24s ease;
  background: var(--bg-surface);
}
.accordion.is-open .accordion-content {
  max-height: 460px;
}

.model-option-row {
  width: 100%;
  padding: 12px 15px;
  border: none;
  border-top: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-primary);
  display: flex;
  justify-content: space-between;
  align-items: center;
  text-align: left;
  cursor: pointer;
}

.model-option-row.is-selected {
  background: var(--accent-soft);
}

.option-name {
  font-size: 14px;
  font-weight: 700;
}

.option-price {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.option-check {
  color: var(--accent-primary);
}

.referral-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: var(--shadow-card);
}

.ref-stats {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ref-label {
  font-size: 14px;
  font-weight: 700;
}

.ref-count {
  font-size: 14px;
  font-weight: 800;
  color: var(--success);
  background: rgba(34, 197, 94, 0.14);
  padding: 3px 10px;
  border-radius: var(--radius-pill);
}

.ref-link-input {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 10px 12px;
  color: var(--text-secondary);
  font-size: 13px;
  outline: none;
}

.ref-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.btn-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px;
  border-radius: var(--radius-md);
  border: none;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-action.copy {
  background: var(--bg-surface-hover);
  color: var(--text-primary);
}

.btn-action.share {
  background: var(--accent-gradient);
  color: var(--text-on-accent);
}

.ref-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.prefs-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--shadow-card);
}

.live-preview {
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--bg-base);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-bubble {
  max-width: 85%;
  padding: 9px 12px;
  border-radius: 14px;
  font-family: var(--chat-font-family);
  font-size: var(--chat-font-size);
  line-height: 1.4;
}

.preview-bubble.ai {
  align-self: flex-start;
  background: var(--chat-bubble-ai);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-bottom-left-radius: 4px;
}

.preview-bubble.user {
  align-self: flex-end;
  background: var(--chat-bubble-user);
  color: var(--chat-bubble-user-text);
  border-bottom-right-radius: 4px;
}

.preview-action {
  color: var(--chat-action-color);
  font-style: italic;
}

.prefs-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.theme-swatches {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.theme-swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 4px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  cursor: pointer;
}

.theme-swatch.active {
  border-color: var(--accent-primary);
  background: var(--accent-soft);
  color: var(--text-primary);
}

.swatch-dot {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid;
  display: flex;
  align-items: center;
  justify-content: center;
}

.swatch-core {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.swatch-label {
  font-size: 11px;
  font-weight: 700;
}

.prefs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.prefs-row.clickable {
  cursor: pointer;
}

.prefs-label {
  font-size: 13.5px;
  font-weight: 700;
}

.prefs-pills {
  display: flex;
  gap: 5px;
}

.prefs-pills button {
  padding: 6px 10px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.prefs-pills button.active {
  background: var(--accent-gradient);
  border-color: transparent;
  color: var(--text-on-accent);
}

.mini-check {
  width: 18px;
  height: 18px;
  accent-color: var(--accent-primary);
}

.btn-logout {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(239, 68, 68, 0.1);
  color: var(--danger);
  border: 1px solid rgba(239, 68, 68, 0.28);
  padding: 14px;
  border-radius: var(--radius-lg);
  font-size: 14.5px;
  font-weight: 700;
  cursor: pointer;
}

.loading-state {
  display: flex;
  justify-content: center;
  padding: 80px 0;
}

.spinner {
  width: 30px;
  height: 30px;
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
