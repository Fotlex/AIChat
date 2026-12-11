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
  const val = (e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 6);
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
          Войдите через Telegram, чтобы синхронизировать баланс, чаты и персонажей.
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
          Отправьте команду <code>/login</code> нашему Telegram-боту, чтобы получить код.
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
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  width: 100vw;
  padding: 16px;
  background: linear-gradient(160deg, #4c2a4e 0%, #2c2c40 100%);
}
.auth-card {
  background-color: rgba(26, 26, 26, 0.95);
  backdrop-filter: blur(10px);
  padding: 28px 24px;
  border-radius: 20px;
  width: 100%;
  max-width: 400px;
  text-align: center;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(80, 80, 80, 0.5);
  color: white;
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
  color: #81b2ff;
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
  border-top-color: #7b61ff;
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
  color: #b4b4be;
  line-height: 1.45;
}
.tg-bot-btn {
  display: block;
  width: 100%;
  padding: 14px;
  border-radius: 14px;
  background: #2481cc;
  color: #fff;
  font-weight: 700;
  font-size: 15px;
  text-decoration: none;
  transition: opacity 0.2s;
}
.tg-bot-btn:hover {
  opacity: 0.92;
}
.hint-text {
  font-size: 13px;
  color: #b4b4be;
}
.code-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
}
.code-label {
  font-size: 13px;
  color: #8e8e93;
  font-weight: 600;
}
.code-input {
  width: 100%;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 8px;
  text-align: center;
  outline: none;
}
.code-input:focus {
  border-color: #7b61ff;
}
.submit-btn {
  width: 100%;
  padding: 14px;
  border-radius: 14px;
  border: none;
  background: linear-gradient(135deg, #7b61ff, #6366f1);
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
  color: #ff4d4d;
  font-size: 14px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>