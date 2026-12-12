<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useUserStore } from "@/store/user";
import { useAuthStore } from "@/store/auth";
import { THEMES, usePreferencesStore } from "@/store/preferences";
import { useToast } from "@/composables/useToast";
import { formatAmount } from "@/utils/format";
import type { ChatFont, ChatFontSize, ChatLayout, FxMode } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import BaseSheet from "@/components/ui/BaseSheet.vue";
import ModelPickerSheet from "@/components/chat/ModelPickerSheet.vue";

defineOptions({ name: "MeView" });

const LAYOUTS: { key: ChatLayout; label: string }[] = [
  { key: "novel", label: "Роман" },
  { key: "bubbles", label: "Пузыри" },
];

const FONTS: { key: ChatFont; label: string }[] = [
  { key: "system", label: "Обычный" },
  { key: "serif", label: "Книжный" },
  { key: "mono", label: "Моно" },
];

const SIZES: { key: ChatFontSize; label: string }[] = [
  { key: "sm", label: "S" },
  { key: "md", label: "M" },
  { key: "lg", label: "L" },
];

const FX: { key: FxMode; label: string }[] = [
  { key: "auto", label: "Авто" },
  { key: "full", label: "Полные" },
  { key: "lite", label: "Лёгкие" },
];

const router = useRouter();
const userStore = useUserStore();
const authStore = useAuthStore();
const prefs = usePreferencesStore();
const { showToast } = useToast();

const isModelsOpen = ref(false);
const isNameOpen = ref(false);
const nameDraft = ref("");
const savingName = ref(false);
const confirmLogout = ref(false);
let logoutTimer: ReturnType<typeof setTimeout> | undefined;

const user = computed(() => userStore.currentUser);
const initial = computed(
  () => (user.value?.username || "?").charAt(0).toUpperCase() || "?",
);

const fxHint = computed(() => {
  if (prefs.fx === "auto")
    return prefs.isLowEnd
      ? "Устройство слабое — включены лёгкие анимации"
      : "Подбирается под устройство";
  return prefs.fx === "lite"
    ? "Без теней и плавных появлений — быстрее на старых телефонах"
    : "Все анимации и тени";
});

onMounted(() => {
  void userStore.bootstrap();
});

onBeforeUnmount(() => clearTimeout(logoutTimer));

async function onSelectModel(id: number) {
  const ok = await userStore.selectLlm(id);
  if (ok) isModelsOpen.value = false;
}

function openName() {
  nameDraft.value = user.value?.username ?? "";
  isNameOpen.value = true;
}

async function saveName() {
  const name = nameDraft.value.trim();
  if (name.length < 2) {
    showToast("Минимум 2 символа", "error");
    return;
  }
  if (name === user.value?.username) {
    isNameOpen.value = false;
    return;
  }
  savingName.value = true;
  try {
    await userStore.updateUsername(name);
    isNameOpen.value = false;
    showToast("Имя обновлено", "success");
  } catch (e: unknown) {
    showToast(
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось сохранить имя",
      "error",
    );
  } finally {
    savingName.value = false;
  }
}

function openMyProfile() {
  const id = user.value?.id;
  if (id) router.push({ name: "profile", params: { id } });
}

async function logout() {
  if (!confirmLogout.value) {
    confirmLogout.value = true;
    clearTimeout(logoutTimer);
    logoutTimer = setTimeout(() => (confirmLogout.value = false), 3000);
    return;
  }
  await authStore.logout();
  window.location.replace("/login");
}
</script>

<template>
  <div class="me page-in">
    <div class="scroll scroll-y">
      <div class="frame">
        <div class="col">
          <section class="id-card">
            <span class="ava display">{{ initial }}</span>
            <div class="id-text">
              <span class="handle display">
                @{{ user?.username || "без имени" }}
              </span>
              <span v-if="user" class="id-sub">ID {{ user.id }}</span>
            </div>
            <button
              type="button"
              class="icon-btn"
              aria-label="Изменить имя"
              @click="openName"
            >
              <AppIcon name="edit" :size="17" />
            </button>
          </section>

          <div class="stats">
            <button
              type="button"
              class="stat"
              @click="router.push({ name: 'wallet' })"
            >
              <span class="stat-val">
                <CurrencyMark :size="16" />
                {{ formatAmount(userStore.balance) }}
              </span>
              <span class="stat-lab">Кристаллы</span>
            </button>
            <button
              type="button"
              class="stat"
              @click="router.push({ name: 'wallet' })"
            >
              <span class="stat-val">{{ user?.referrals_count ?? 0 }}</span>
              <span class="stat-lab">Друзей</span>
            </button>
            <button type="button" class="stat" @click="openMyProfile">
              <span class="stat-val">
                <AppIcon name="sparkles" :size="17" />
              </span>
              <span class="stat-lab">Мои герои</span>
            </button>
          </div>

          <section class="sec">
            <div class="eyebrow">Диалоги</div>
            <div class="group">
              <button
                type="button"
                class="group-row"
                @click="isModelsOpen = true"
              >
                <span class="row-ico"><AppIcon name="cpu" :size="18" /></span>
                <span class="row-text">
                  <span class="row-title">Модель по умолчанию</span>
                  <span class="row-sub">
                    {{ userStore.activeLlm?.name ?? "Загрузка…" }}
                    <template v-if="userStore.activeLlm">
                      · {{ userStore.activeLlm.cost_per_request }}
                      <CurrencyMark :size="11" />
                      за ответ
                    </template>
                  </span>
                </span>
                <AppIcon name="chevron-right" :size="18" class="row-chev" />
              </button>
              <button type="button" class="group-row" @click="openMyProfile">
                <span class="row-ico"><AppIcon name="user" :size="18" /></span>
                <span class="row-text">
                  <span class="row-title">Мой публичный профиль</span>
                  <span class="row-sub">Как вас видят другие авторы</span>
                </span>
                <AppIcon name="chevron-right" :size="18" class="row-chev" />
              </button>
            </div>
          </section>

          <button
            type="button"
            class="btn btn-danger btn-block logout desktop-only"
            @click="logout"
          >
            <AppIcon name="logout" :size="17" />
            {{ confirmLogout ? "Нажмите ещё раз для выхода" : "Выйти" }}
          </button>
        </div>

        <div class="col">
          <section class="sec">
            <div class="eyebrow">Оформление</div>

            <div class="preview" :class="prefs.chatLayout">
              <div class="pv-ai">
                <span class="pv-who">Аврора</span>
                <p class="pv-text">
                  <em v-if="prefs.highlightActions" class="pv-act">
                    поправляет прядь волос
                  </em>
                  <template v-else>*поправляет прядь волос*</template>
                  Ты всё-таки пришёл. Я ждала.
                </p>
              </div>
              <div class="pv-user">Как я мог не прийти?</div>
            </div>

            <div class="themes" role="radiogroup" aria-label="Тема">
              <button
                v-for="t in THEMES"
                :key="t.id"
                type="button"
                role="radio"
                class="theme"
                :class="{ 'is-active': prefs.theme === t.id }"
                :aria-checked="prefs.theme === t.id"
                @click="prefs.theme = t.id"
              >
                <span class="sw" :style="{ background: t.bg }">
                  <span
                    class="sw-bar"
                    :style="{ background: t.surface }"
                  ></span>
                  <span class="sw-dot" :style="{ background: t.accent }"></span>
                </span>
                <span class="sw-name">{{ t.label }}</span>
              </button>
            </div>

            <div class="group opts">
              <div class="opt">
                <span class="opt-label">Подача ответов</span>
                <div class="segmented">
                  <button
                    v-for="l in LAYOUTS"
                    :key="l.key"
                    type="button"
                    :class="{ 'is-active': prefs.chatLayout === l.key }"
                    @click="prefs.chatLayout = l.key"
                  >
                    {{ l.label }}
                  </button>
                </div>
              </div>

              <div class="opt">
                <span class="opt-label">Шрифт диалогов</span>
                <div class="segmented">
                  <button
                    v-for="f in FONTS"
                    :key="f.key"
                    type="button"
                    :class="[
                      `font-${f.key}`,
                      { 'is-active': prefs.chatFont === f.key },
                    ]"
                    @click="prefs.chatFont = f.key"
                  >
                    {{ f.label }}
                  </button>
                </div>
              </div>

              <div class="opt">
                <span class="opt-label">Размер текста</span>
                <div class="segmented">
                  <button
                    v-for="s in SIZES"
                    :key="s.key"
                    type="button"
                    :class="{ 'is-active': prefs.chatFontSize === s.key }"
                    @click="prefs.chatFontSize = s.key"
                  >
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <label class="opt inline">
                <span class="opt-label">Выделять *действия*</span>
                <input
                  v-model="prefs.highlightActions"
                  type="checkbox"
                  class="switch"
                />
              </label>

              <div class="opt">
                <span class="opt-label">Анимации</span>
                <div class="segmented">
                  <button
                    v-for="f in FX"
                    :key="f.key"
                    type="button"
                    :class="{ 'is-active': prefs.fx === f.key }"
                    @click="prefs.fx = f.key"
                  >
                    {{ f.label }}
                  </button>
                </div>
                <span class="opt-hint">{{ fxHint }}</span>
              </div>
            </div>
          </section>

          <button
            type="button"
            class="btn btn-danger btn-block logout mobile-only"
            @click="logout"
          >
            <AppIcon name="logout" :size="17" />
            {{ confirmLogout ? "Нажмите ещё раз для выхода" : "Выйти" }}
          </button>

          <p class="foot">AIChat · Folio</p>
        </div>
      </div>
    </div>

    <ModelPickerSheet
      :open="isModelsOpen"
      :models="userStore.llms"
      :selected-id="userStore.activeLlm?.id"
      :balance="userStore.balance"
      @close="isModelsOpen = false"
      @select="onSelectModel"
    />

    <BaseSheet
      :open="isNameOpen"
      title="Имя автора"
      subtitle="Показывается на ваших персонажах в ленте"
      @close="isNameOpen = false"
    >
      <form class="name-form" @submit.prevent="saveName">
        <label class="name-field">
          <span class="at">@</span>
          <input
            v-model="nameDraft"
            class="field"
            maxlength="20"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="done"
            placeholder="nickname"
          />
        </label>
        <span class="counter">{{ nameDraft.length }}/20</span>
      </form>
      <template #footer>
        <button
          type="button"
          class="btn btn-primary btn-block"
          :disabled="savingName || nameDraft.trim().length < 2"
          @click="saveName"
        >
          <span v-if="savingName" class="spinner"></span>
          <template v-else>Сохранить</template>
        </button>
      </template>
    </BaseSheet>
  </div>
</template>

<style scoped>
.me {
  height: 100%;
  overflow: hidden;
}

.scroll {
  height: 100%;
  padding: 4px 16px var(--dock-space, 24px);
}

.frame {
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.id-card {
  display: flex;
  align-items: center;
  gap: 14px;
}

.ava {
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  background: var(--c-accent);
  color: var(--c-accent-ink);
  box-shadow:
    0 0 0 4px var(--c-bg),
    0 0 0 5px var(--c-accent-line);
}

.id-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.handle {
  font-size: 24px;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.id-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--c-text-3);
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.stat {
  height: 72px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: var(--r-md);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  transition: transform var(--t-fast) var(--ease-out);
}

.stat:active {
  transform: scale(0.96);
}

.stat-val {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 17px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.stat-lab {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-text-2);
}

.sec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: var(--r-lg);
  background: var(--c-bg);
  border: 1px solid var(--c-line);
  font-family: var(--chat-font);
  font-size: var(--chat-size);
  line-height: var(--chat-line);
}

.pv-who {
  display: none;
}

.pv-text {
  padding: 10px 14px;
  border-radius: 18px 18px 18px 6px;
  background: var(--msg-ai-bg);
  border: 1px solid var(--c-line);
  max-width: 88%;
}

.pv-act {
  color: var(--msg-action);
}

.preview.novel .pv-who {
  display: block;
  margin: 0 0 4px 14px;
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--c-accent);
}

.preview.novel .pv-text {
  max-width: 100%;
  padding: 0 0 0 13px;
  border: 0;
  border-left: 2px solid var(--c-accent-line);
  border-radius: 0;
  background: none;
}

.pv-user {
  align-self: flex-end;
  max-width: 80%;
  padding: 9px 14px;
  border-radius: 18px 18px 6px 18px;
  background: var(--msg-user-bg);
  color: var(--msg-user-text);
}

.themes {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.theme {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.sw {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1.15;
  border-radius: var(--r-md);
  border: 1px solid var(--c-line-strong);
  overflow: hidden;
  transition:
    transform var(--t-base) var(--ease-spring),
    box-shadow var(--t-base);
}

.sw-bar {
  position: absolute;
  left: 18%;
  right: 18%;
  top: 22%;
  height: 22%;
  border-radius: 6px;
}

.sw-dot {
  position: absolute;
  right: 16%;
  bottom: 14%;
  width: 34%;
  aspect-ratio: 1;
  border-radius: 50%;
}

.theme.is-active .sw {
  transform: translate3d(0, -2px, 0);
  box-shadow:
    0 0 0 2px var(--c-bg),
    0 0 0 4px var(--c-accent);
}

.sw-name {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-text-2);
}

.theme.is-active .sw-name {
  color: var(--c-text);
}

.opts {
  padding: 4px 0;
}

.opt {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
}

.opt + .opt {
  border-top: 1px solid var(--c-line);
}

.opt.inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
}

.opt-label {
  font-size: 14.5px;
  font-weight: 600;
}

.opt-hint {
  font-size: 12px;
  line-height: 1.4;
  color: var(--c-text-3);
}

.font-serif {
  font-family: var(--font-display);
}

.font-mono {
  font-family: var(--font-mono);
}

.logout {
  margin-top: 4px;
}

.foot {
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-text-3);
}

.desktop-only {
  display: none;
}

.name-form {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.name-field {
  position: relative;
  width: 100%;
}

.at {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--c-text-3);
  font-weight: 700;
}

.name-field .field {
  padding-left: 30px;
  font-weight: 700;
}

@media (min-width: 900px) {
  .frame {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    align-items: start;
    gap: 28px;
  }
  .desktop-only {
    display: inline-flex;
  }
  .mobile-only {
    display: none;
  }
}
</style>
