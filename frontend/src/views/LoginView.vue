<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/store/auth";
import { consumeStartRoute, useTelegram } from "@/composables/useTelegram";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const CODE_LEN = 6;

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { isTelegramMiniApp, haptic } = useTelegram();

const errorMsg = ref("");
const isLoading = ref(false);
const code = ref("");
const focused = ref(false);
const codeRef = ref<HTMLInputElement | null>(null);

const botLink = computed(() =>
  authStore.botUrl ? `${authStore.botUrl}?start=login` : "",
);

function goNext() {
  const r = route.query.redirect;
  const safe =
    typeof r === "string" && r.startsWith("/") && !r.startsWith("//");
  router.replace(safe ? r : (consumeStartRoute() ?? "/"));
}

async function telegramLogin() {
  const initData = window.Telegram?.WebApp?.initData;
  if (!initData) return;
  errorMsg.value = "";
  isLoading.value = true;
  try {
    await authStore.loginWithTelegram(initData);
    goNext();
  } catch (e: unknown) {
    errorMsg.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось войти через Telegram";
  } finally {
    isLoading.value = false;
  }
}

onMounted(async () => {
  if (isTelegramMiniApp) {
    await telegramLogin();
  } else {
    void authStore.fetchWebConfig();
    await nextTick();
    codeRef.value?.focus();
  }
});

function onCodeInput(e: Event) {
  const val = (e.target as HTMLInputElement).value
    .replace(/\D/g, "")
    .slice(0, CODE_LEN);
  code.value = val;
  (e.target as HTMLInputElement).value = val;
  if (errorMsg.value) errorMsg.value = "";
  if (val.length === CODE_LEN) void webLogin();
}

async function webLogin() {
  if (code.value.length !== CODE_LEN || isLoading.value) return;
  isLoading.value = true;
  errorMsg.value = "";
  try {
    await authStore.loginWithWebCode(code.value);
    goNext();
  } catch (e: unknown) {
    errorMsg.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Неверный или просроченный код";
    haptic("error");
    code.value = "";
    await nextTick();
    codeRef.value?.focus();
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <div class="login">
    <div class="ambient" aria-hidden="true"></div>

    <div class="card page-in">
      <div class="brand">
        <span class="brand-gem"><CurrencyMark :size="56" /></span>
        <h1 class="wordmark display">AIChat</h1>
        <p class="slogan">Истории, которые отвечают</p>
      </div>

      <div v-if="isTelegramMiniApp" class="tg">
        <template v-if="!errorMsg">
          <div class="spinner"></div>
          <p class="muted">Входим через Telegram…</p>
        </template>
        <template v-else>
          <p class="error">{{ errorMsg }}</p>
          <button
            type="button"
            class="btn btn-primary btn-block"
            :disabled="isLoading"
            @click="telegramLogin"
          >
            <AppIcon name="refresh" :size="16" />
            Попробовать снова
          </button>
        </template>
      </div>

      <div v-else class="web">
        <ol class="steps">
          <li>
            <span class="num">1</span>
            <div class="step-body">
              <span class="step-title">Получите код в боте</span>
              <a
                v-if="botLink"
                :href="botLink"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn-soft btn-sm tg-btn"
              >
                <AppIcon name="send" :size="15" />
                Открыть Telegram
              </a>
              <span v-else class="muted small">
                Отправьте боту команду <code>/login</code>
              </span>
            </div>
          </li>
          <li>
            <span class="num">2</span>
            <div class="step-body">
              <span class="step-title">Введите 6 цифр</span>
              <label
                class="cells"
                :class="{ error: !!errorMsg, busy: isLoading }"
              >
                <input
                  ref="codeRef"
                  class="cells-input"
                  :value="code"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  :maxlength="CODE_LEN"
                  aria-label="Код из бота"
                  @input="onCodeInput"
                  @focus="focused = true"
                  @blur="focused = false"
                />
                <span
                  v-for="i in CODE_LEN"
                  :key="i"
                  class="cell"
                  :class="{
                    filled: code.length >= i,
                    cur: focused && code.length === i - 1,
                  }"
                >
                  {{ code[i - 1] ?? "" }}
                </span>
              </label>
            </div>
          </li>
        </ol>

        <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

        <button
          type="button"
          class="btn btn-primary btn-lg btn-block"
          :disabled="code.length !== CODE_LEN || isLoading"
          @click="webLogin"
        >
          <span v-if="isLoading" class="spinner"></span>
          <template v-else>Войти</template>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--safe-top) + 16px) 16px calc(var(--safe-bottom) + 16px);
  overflow-y: auto;
}

.card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.brand-gem {
  margin-bottom: 8px;
  animation: float 4s ease-in-out infinite;
}

:root[data-fx="lite"] .brand-gem {
  animation: none;
}

@keyframes float {
  50% {
    transform: translate3d(0, -6px, 0) rotate(-4deg);
  }
}

.wordmark {
  font-size: 44px;
  line-height: 1;
}

.slogan {
  font-size: 15px;
  color: var(--c-text-2);
}

.tg {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  min-height: 96px;
  justify-content: center;
}

.muted {
  color: var(--c-text-2);
  font-size: 14px;
}

.small {
  font-size: 13px;
}

.error {
  color: var(--c-danger);
  font-size: 13.5px;
  font-weight: 600;
  text-align: center;
}

.web {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border-radius: var(--r-xl);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
}

.steps {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.steps li {
  display: flex;
  gap: 12px;
}

.num {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-s3);
  font-size: 12.5px;
  font-weight: 800;
}

.step-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.step-title {
  font-size: 14.5px;
  font-weight: 700;
  line-height: 26px;
}

.tg-btn {
  color: var(--c-text);
}

code {
  font-family: var(--font-mono);
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--c-s2);
}

.cells {
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  cursor: text;
}

.cells-input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  border: 0;
  color: transparent;
  caret-color: transparent;
  font-size: 16px;
}

.cell {
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-sm);
  background: var(--c-s2);
  border: 1.5px solid var(--c-line);
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  transition:
    border-color var(--t-base),
    transform var(--t-fast) var(--ease-out);
}

.cell.filled {
  border-color: var(--c-line-strong);
}

.cell.cur {
  border-color: var(--c-accent);
}

.cells.error .cell {
  border-color: var(--c-danger);
}

.cells.busy .cell {
  opacity: 0.6;
}
</style>
