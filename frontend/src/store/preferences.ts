import { defineStore } from "pinia";
import { ref, watch } from "vue";

export type AppTheme = "luna" | "obsidian" | "velvet";
export type ChatFont = "system" | "serif" | "mono";
export type ChatFontSize = "sm" | "md" | "lg";

const STORAGE_KEY = "aichat_prefs_v1";

const FONT_MAP: Record<ChatFont, string> = {
  system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

const SIZE_MAP: Record<ChatFontSize, string> = {
  sm: "14px",
  md: "15px",
  lg: "17px",
};

export const usePreferencesStore = defineStore("preferences", () => {
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  })();

  const theme = ref<AppTheme>(saved.theme || "luna");
  const chatFont = ref<ChatFont>(saved.chatFont || "system");
  const chatFontSize = ref<ChatFontSize>(saved.chatFontSize || "md");

  function applyToDocument() {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme.value);
    root.style.setProperty("--chat-font-family", FONT_MAP[chatFont.value]);
    root.style.setProperty("--chat-font-size", SIZE_MAP[chatFontSize.value]);
  }

  watch(
    [theme, chatFont, chatFontSize],
    () => {
      applyToDocument();
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            theme: theme.value,
            chatFont: chatFont.value,
            chatFontSize: chatFontSize.value,
          }),
        );
      } catch {}
    },
    { immediate: true },
  );

  return {
    theme,
    chatFont,
    chatFontSize,
    applyToDocument,
  };
});
