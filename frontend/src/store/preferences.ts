import { defineStore } from "pinia";
import { ref, watch } from "vue";
import type { AppTheme, ChatFont, ChatFontSize } from "@/types";

const STORAGE_KEY = "aichat_prefs_v2";

const VALID_THEMES: AppTheme[] = ["atelier", "aurora", "velvet", "paper"];

const FONT_MAP: Record<ChatFont, string> = {
  system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

const SIZE_MAP: Record<ChatFontSize, string> = {
  sm: "13.5px",
  md: "15px",
  lg: "17px",
};

export const THEME_META: {
  id: AppTheme;
  label: string;
  bg: string;
  accent: string;
}[] = [
  { id: "atelier", label: "Ателье", bg: "#0B0C10", accent: "#FF785A" },
  { id: "aurora", label: "Север", bg: "#070D0E", accent: "#2DD4BF" },
  { id: "velvet", label: "Гранат", bg: "#10090D", accent: "#F43F5E" },
  { id: "paper", label: "День", bg: "#F4F2ED", accent: "#DF5636" },
];

export const usePreferencesStore = defineStore("preferences", () => {
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  })();

  const initialTheme: AppTheme = VALID_THEMES.includes(saved.theme)
    ? saved.theme
    : "atelier";

  const theme = ref<AppTheme>(initialTheme);
  const chatFont = ref<ChatFont>(saved.chatFont || "system");
  const chatFontSize = ref<ChatFontSize>(saved.chatFontSize || "md");
  const highlightActions = ref<boolean>(
    typeof saved.highlightActions === "boolean" ? saved.highlightActions : true,
  );

  function applyToDocument() {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme.value);
    root.style.setProperty("--chat-font-family", FONT_MAP[chatFont.value]);
    root.style.setProperty("--chat-font-size", SIZE_MAP[chatFontSize.value]);
  }

  function cycleTheme() {
    const idx = VALID_THEMES.indexOf(theme.value);
    theme.value = VALID_THEMES[(idx + 1) % VALID_THEMES.length]!;
  }

  watch(
    [theme, chatFont, chatFontSize, highlightActions],
    () => {
      applyToDocument();
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            theme: theme.value,
            chatFont: chatFont.value,
            chatFontSize: chatFontSize.value,
            highlightActions: highlightActions.value,
          }),
        );
      } catch {
        // storage disabled
      }
    },
    { immediate: true },
  );

  return {
    theme,
    chatFont,
    chatFontSize,
    highlightActions,
    applyToDocument,
    cycleTheme,
  };
});
