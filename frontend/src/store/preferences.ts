import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import type {
  AppTheme,
  ChatFont,
  ChatFontSize,
  ChatLayout,
  FxMode,
} from "@/types";
import { syncTelegramColors } from "@/composables/useTelegram";

const STORAGE_KEY = "aichat_prefs_v3";

export interface ThemeMeta {
  id: AppTheme;
  label: string;
  bg: string;
  surface: string;
  accent: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: "ink",
    label: "Чернила",
    bg: "#0c0d0b",
    surface: "#1d1f1a",
    accent: "#d4ff4a",
  },
  {
    id: "lagoon",
    label: "Лагуна",
    bg: "#081113",
    surface: "#152325",
    accent: "#5eead4",
  },
  {
    id: "rose",
    label: "Роза",
    bg: "#120a0e",
    surface: "#24161e",
    accent: "#ff7aa8",
  },
  {
    id: "ember",
    label: "Янтарь",
    bg: "#110d08",
    surface: "#231c13",
    accent: "#ffb547",
  },
  {
    id: "paper",
    label: "Бумага",
    bg: "#f4f2ec",
    surface: "#ffffff",
    accent: "#1b1c16",
  },
];

/** @deprecated legacy alias for old SettingsView */
export const THEME_META = THEMES;

const VALID_THEMES = THEMES.map((t) => t.id);

const FONT_MAP: Record<ChatFont, string> = {
  system: "var(--font-ui)",
  serif: "var(--font-display)",
  mono: "var(--font-mono)",
};

const SIZE_MAP: Record<ChatFontSize, string> = {
  sm: "14px",
  md: "15.5px",
  lg: "17.5px",
};

function detectLowEnd(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return true;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2)
    return true;
  if (
    typeof nav.hardwareConcurrency === "number" &&
    nav.hardwareConcurrency <= 2
  )
    return true;
  return false;
}

function readSaved(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const usePreferencesStore = defineStore("preferences", () => {
  const saved = readSaved();
  const isLowEnd = detectLowEnd();

  const theme = ref<AppTheme>(pick(saved.theme, VALID_THEMES, "ink"));
  const chatFont = ref<ChatFont>(
    pick(saved.chatFont, ["system", "serif", "mono"] as const, "system"),
  );
  const chatFontSize = ref<ChatFontSize>(
    pick(saved.chatFontSize, ["sm", "md", "lg"] as const, "md"),
  );
  const chatLayout = ref<ChatLayout>(
    pick(saved.chatLayout, ["novel", "bubbles"] as const, "novel"),
  );
  const highlightActions = ref<boolean>(
    typeof saved.highlightActions === "boolean" ? saved.highlightActions : true,
  );
  const fx = ref<FxMode>(
    pick(saved.fx, ["auto", "full", "lite"] as const, "auto"),
  );

  const resolvedFx = computed<"full" | "lite">(() =>
    fx.value === "auto" ? (isLowEnd ? "lite" : "full") : fx.value,
  );

  const themeMeta = computed(
    () => THEMES.find((t) => t.id === theme.value) ?? THEMES[0]!,
  );

  function applyToDocument() {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme.value);
    root.setAttribute("data-fx", resolvedFx.value);
    root.setAttribute("data-chat", chatLayout.value);
    root.style.setProperty("--chat-font", FONT_MAP[chatFont.value]);
    root.style.setProperty("--chat-size", SIZE_MAP[chatFontSize.value]);
    syncTelegramColors(themeMeta.value.bg);
  }

  function cycleTheme() {
    const idx = VALID_THEMES.indexOf(theme.value);
    theme.value = VALID_THEMES[(idx + 1) % VALID_THEMES.length]!;
  }

  watch(
    [theme, chatFont, chatFontSize, chatLayout, highlightActions, fx],
    () => {
      applyToDocument();
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            theme: theme.value,
            chatFont: chatFont.value,
            chatFontSize: chatFontSize.value,
            chatLayout: chatLayout.value,
            highlightActions: highlightActions.value,
            fx: fx.value,
          }),
        );
      } catch {
      }
    },
  );

  return {
    theme,
    chatFont,
    chatFontSize,
    chatLayout,
    highlightActions,
    fx,
    resolvedFx,
    isLowEnd,
    themeMeta,
    applyToDocument,
    cycleTheme,
  };
});
