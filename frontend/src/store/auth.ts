import { defineStore } from "pinia";
import { ref, computed } from "vue";
import axios from "axios";
import { useTelegram } from "@/composables/useTelegram";

export const useAuthStore = defineStore("auth", () => {
  const accessToken = ref<string | null>(null);
  const isInitialized = ref(false);
  const botUrl = ref<string | null>(
    import.meta.env.VITE_TELEGRAM_BOT_LINK || null,
  );

  let initPromise: Promise<boolean> | null = null;
  let refreshPromise: Promise<string | null> | null = null;
  let configPromise: Promise<string | null> | null = null;

  const isAuthenticated = computed(() => Boolean(accessToken.value));

  function setTokens(access: string, refresh?: string) {
    accessToken.value = access;
    const { isTelegramMiniApp } = useTelegram();
    if (isTelegramMiniApp && refresh) {
      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);
    }
  }

  function clearTokens() {
    accessToken.value = null;
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  }

  async function refreshAccessToken(): Promise<string | null> {
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      const { isTelegramMiniApp } = useTelegram();
      try {
        if (isTelegramMiniApp) {
          const refresh = localStorage.getItem("refresh_token");
          if (!refresh) {
            clearTokens();
            return null;
          }
          const { data } = await axios.post("/api/v1/auth/refresh/", {
            refresh,
          });
          setTokens(data.access, data.refresh);
          return data.access as string;
        } else {
          const { data } = await axios.post(
            "/api/v1/auth/refresh/",
            {},
            { withCredentials: true },
          );
          accessToken.value = data.access;
          return data.access as string;
        }
      } catch {
        clearTokens();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function initAuth(): Promise<boolean> {
    if (accessToken.value) {
      isInitialized.value = true;
      return true;
    }
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const { isTelegramMiniApp } = useTelegram();
      try {
        if (isTelegramMiniApp) {
          const storedAccess = localStorage.getItem("access_token");
          if (storedAccess) {
            accessToken.value = storedAccess;
            return true;
          }
          const refreshed = await refreshAccessToken();
          return Boolean(refreshed);
        } else {
          localStorage.removeItem("access_token");
          localStorage.removeItem("refresh_token");
          const refreshed = await refreshAccessToken();
          return Boolean(refreshed);
        }
      } finally {
        isInitialized.value = true;
        initPromise = null;
      }
    })();

    return initPromise;
  }

  async function fetchWebConfig() {
    if (botUrl.value) return botUrl.value;
    if (configPromise) return configPromise;

    configPromise = (async () => {
      try {
        const { data } = await axios.get("/api/v1/auth/web/config/");
        if (data.bot_url) {
          botUrl.value = data.bot_url;
        }
      } catch {
        // optional config fallback
      } finally {
        configPromise = null;
      }
      return botUrl.value;
    })();

    return configPromise;
  }

  async function loginWithTelegram(initData: string) {
    const { data } = await axios.post("/api/v1/auth/telegram/", { initData });
    setTokens(data.access, data.refresh);
    isInitialized.value = true;
  }

  async function loginWithWebCode(code: string) {
    const { data } = await axios.post(
      "/api/v1/auth/web/verify/",
      { code },
      { withCredentials: true },
    );
    accessToken.value = data.access;
    isInitialized.value = true;
    return data.user;
  }

  async function logout() {
    const { isTelegramMiniApp } = useTelegram();
    const refresh = isTelegramMiniApp
      ? localStorage.getItem("refresh_token")
      : undefined;
    try {
      await axios.post("/api/v1/auth/logout/", refresh ? { refresh } : {}, {
        withCredentials: true,
      });
    } catch {
      // ignore network failures on logout
    } finally {
      clearTokens();
    }
  }

  return {
    accessToken,
    isInitialized,
    isAuthenticated,
    botUrl,
    setTokens,
    clearTokens,
    refreshAccessToken,
    initAuth,
    fetchWebConfig,
    loginWithTelegram,
    loginWithWebCode,
    logout,
  };
});
