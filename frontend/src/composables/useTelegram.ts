export type InvoiceStatus = "paid" | "cancelled" | "failed" | "pending";

export interface TelegramWebApp {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
  openTelegramLink(url: string): void;
  openInvoice(url: string, callback?: (status: InvoiceStatus) => void): void;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

export function useTelegram() {
  const tg =
    typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;

  const isTelegramMiniApp = Boolean(tg?.initData);

  const openLink = (url: string) => {
    if (isTelegramMiniApp && tg?.openTelegramLink) {
      tg.openTelegramLink(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const openInvoice = (url: string): Promise<InvoiceStatus> => {
    return new Promise((resolve, reject) => {
      if (!tg?.openInvoice) {
        reject(new Error("Telegram WebApp openInvoice is not available"));
        return;
      }
      tg.openInvoice(url, (status) => {
        resolve(status);
      });
    });
  };

  const haptic = (style: "light" | "medium" | "success" = "light") => {
    try {
      if (style === "success") {
        tg?.HapticFeedback?.notificationOccurred("success");
      } else {
        tg?.HapticFeedback?.impactOccurred(style);
      }
    } catch {
      // ignore on unsupported clients
    }
  };

  return {
    openLink,
    openInvoice,
    haptic,
    isAvailable: !!tg,
    isTelegramMiniApp,
  };
}
