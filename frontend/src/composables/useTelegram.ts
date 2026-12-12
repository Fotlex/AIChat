import type { Router } from "vue-router";

export type InvoiceStatus = "paid" | "cancelled" | "failed" | "pending";
export type HapticKind =
  | "light"
  | "medium"
  | "heavy"
  | "select"
  | "success"
  | "error"
  | "warning";

export interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: { start_param?: string };
  platform?: string;
  version?: string;
  ready?: () => void;
  expand?: () => void;
  disableVerticalSwipes?: () => void;
  isVersionAtLeast?: (v: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openTelegramLink(url: string): void;
  openLink?: (url: string) => void;
  openInvoice(url: string, callback?: (status: InvoiceStatus) => void): void;
  BackButton?: {
    show(): void;
    hide(): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
  };
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
    selectionChanged: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

const tg: TelegramWebApp | undefined =
  typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;
const isTelegramMiniApp = Boolean(tg?.initData);
const startParam = tg?.initDataUnsafe?.start_param ?? null;

function atLeast(v: string): boolean {
  try {
    return Boolean(tg?.isVersionAtLeast?.(v));
  } catch {
    return false;
  }
}

/** Call once before mount. */
export function initTelegramShell() {
  if (!isTelegramMiniApp || !tg) return;
  tg.ready?.();
  tg.expand?.();
  if (atLeast("7.7")) tg.disableVerticalSwipes?.();
}

/** Keeps Telegram header/background in sync with current theme. */
export function syncTelegramColors(bg: string) {
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", bg);
  document.documentElement.style.background = bg;
  if (!isTelegramMiniApp || !tg) return;
  try {
    if (atLeast("6.1")) {
      tg.setHeaderColor?.(bg);
      tg.setBackgroundColor?.(bg);
    }
    if (atLeast("7.10")) tg.setBottomBarColor?.(bg);
  } catch {}
}

/** Native Telegram BackButton on non-tab screens. */
export function bindTelegramBackButton(router: Router) {
  const bb = tg?.BackButton;
  if (!isTelegramMiniApp || !bb) return;

  bb.onClick(() => {
    if (window.history.state?.back) router.back();
    else router.replace("/");
  });

  router.afterEach((to) => {
    if (to.meta.tab || to.name === "login") bb.hide();
    else bb.show();
  });
}

function haptic(kind: HapticKind = "light") {
  const h = tg?.HapticFeedback;
  if (!h) return;
  try {
    if (kind === "select") h.selectionChanged();
    else if (kind === "success" || kind === "error" || kind === "warning")
      h.notificationOccurred(kind);
    else h.impactOccurred(kind);
  } catch {}
}

function openLink(url: string) {
  if (isTelegramMiniApp && tg) {
    if (url.startsWith("https://t.me/")) tg.openTelegramLink(url);
    else if (tg.openLink) tg.openLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function openInvoice(url: string): Promise<InvoiceStatus> {
  return new Promise((resolve, reject) => {
    if (!tg?.openInvoice) {
      reject(new Error("Telegram WebApp openInvoice is not available"));
      return;
    }
    tg.openInvoice(url, (status) => resolve(status));
  });
}

export function useTelegram() {
  return {
    openLink,
    openInvoice,
    haptic,
    isAvailable: Boolean(tg),
    isTelegramMiniApp,
    startParam,
  };
}

let startConsumed = false;

export function consumeStartRoute(): string | null {
  if (startConsumed) return null;
  startConsumed = true;
  const fromUrl =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("tgWebAppStartParam")
      : null;
  const param = startParam ?? fromUrl;
  if (!param) return null;
  const match = /^(char|chat)_(\d+)$/.exec(param);
  if (!match) return null;
  return match[1] === "char" ? `/character/${match[2]}` : `/chat/${match[2]}`;
}
