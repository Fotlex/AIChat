<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/store/auth";
import { useTelegram } from "@/composables/useTelegram";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { isTelegramMiniApp } = useTelegram();

const errorMsg = ref("");
const isLoading = ref(false);
const code = ref("");

const loginBotUrl = computed(() => {
  if (!authStore.botUrl) return "";
  return `${authStore.botUrl}?start=login`;
});

const redirectAfterLogin = () => {
  const redirect = route.query.redirect;
  if (typeof redirect === "string" && redirect.startsWith("/")) {
    router.replace(redirect);
  } else {
    router.replace("/");
  }
};

onMounted(async () => {
  const tg = (window as any).Telegram?.WebApp;

  if (isTelegramMiniApp && tg?.initData) {
    isLoading.value = true;
    tg.ready();
    tg.expand();

    try {
      await authStore.loginWithTelegram(tg.initData);
      redirectAfterLogin();
    } catch (e: any) {
      errorMsg.value = e.response?.data?.error || "Ошибка авторизации";
    } finally {
      isLoading.value = false;
    }
  } else {
    await authStore.fetchWebConfig();
  }
});

const onCodeInput = (e: Event) => {
  const val = (e.target as HTMLInputElement).value
    .replace(/\D/g, "")
    .slice(0, 6);
  code.value = val;
};

const handleWebLogin = async () => {
  if (code.value.length !== 6 || isLoading.value) return;
  isLoading.value = true;
  errorMsg.value = "";

  try {
    await authStore.loginWithWebCode(code.value);
    redirectAfterLogin();
  } catch (e: any) {
    errorMsg.value = e.response?.data?.error || "Неверный или просроченный код";
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <div class="auth-wrapper">
    <div class="cosmic-backdrop" aria-hidden="true"></div>
    <div class="auth-card">
      <div class="logo">
        <i-local-crystal class="logo-icon" />
        <h2>AIChat</h2>
      </div>

      <div v-if="isTelegramMiniApp" class="status-container">
        <div v-if="!errorMsg" class="loader">
          <div class="spinner"></div>
          <p>Вход через Telegram...</p>
        </div>
        <p v-else class="error-text">{{ errorMsg }}</p>
      </div>

      <div v-else class="web-login">
        <p class="subtitle">
          Войдите через Telegram, чтобы синхронизировать баланс, чаты и
          персонажей.
        </p>

        <a
          v-if="loginBotUrl"
          :href="loginBotUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="tg-bot-btn"
        >
          1. Получить код в Telegram-боте
        </a>
        <p v-else class="hint-text">
          Отправьте команду <code>/login</code> нашему Telegram-боту, чтобы
          получить код.
        </p>

        <form class="code-form" @submit.prevent="handleWebLogin">
          <label class="code-label">2. Введите 6-значный код</label>
          <input
            :value="code"
            @input="onCodeInput"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            placeholder="000000"
            maxlength="6"
            class="code-input"
          />

          <p v-if="errorMsg" class="error-text">{{ errorMsg }}</p>

          <button
            type="submit"
            class="submit-btn"
            :disabled="code.length !== 6 || isLoading"
          >
            {{ isLoading ? "Проверка..." : "Войти" }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100vw;
  padding: 16px;
  background: var(--bg-base);
}
.auth-card {
  position: relative;
  z-index: 1;
  background: var(--bg-chrome);
  backdrop-filter: blur(12px);
  padding: 28px 24px;
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 400px;
  text-align: center;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
}
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 20px;
}
.logo-icon {
  width: 32px;
  height: 32px;
  color: var(--crystal);
}
.status-container {
  min-height: 80px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}
.spinner {
  width: 30px;
  height: 30px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
.web-login {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.subtitle {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.45;
}
.tg-bot-btn {
  display: block;
  width: 100%;
  padding: 14px;
  border-radius: var(--radius-md);
  background: #2481cc;
  color: #fff;
  font-weight: 700;
  font-size: 15px;
  text-decoration: none;
}
.hint-text {
  font-size: 13px;
  color: var(--text-secondary);
}
.code-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
}
.code-label {
  font-size: 13px;
  color: var(--text-muted);
  font-weight: 600;
}
.code-input {
  width: 100%;
  padding: 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 8px;
  text-align: center;
  outline: none;
}
.code-input:focus {
  border-color: var(--accent-primary);
}
.submit-btn {
  width: 100%;
  padding: 14px;
  border-radius: var(--radius-md);
  border: none;
  background: var(--accent-gradient);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.error-text {
  color: var(--danger);
  font-size: 14px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
