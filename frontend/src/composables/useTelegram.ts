export type InvoiceStatus = "paid" | "cancelled" | "failed" | "pending";

export interface TelegramWebApp {
  initData?: string;
  openTelegramLink(url: string): void;
  openInvoice(url: string, callback?: (status: InvoiceStatus) => void): void;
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
    tg?.openTelegramLink(url);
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

  return {
    openLink,
    openInvoice,
    isAvailable: !!tg,
    isTelegramMiniApp,
  };
}