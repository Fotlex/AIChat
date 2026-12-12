import { defineStore } from "pinia";
import { ref, shallowRef } from "vue";
import type { ActiveDiscount, Tariff } from "@/types";
import { getTariffs, type TariffProvider } from "@/api";
import { useTelegram } from "@/composables/useTelegram";

const TARIFF_TTL_MS = 5 * 60_000;

export const useTariffStore = defineStore("tariffs", () => {
  const tariffs = shallowRef<Tariff[]>([]);
  const activeDiscount = ref<ActiveDiscount | null>(null);
  const isLoading = ref(false);
  const loadError = ref(false);

  let loadedProvider: TariffProvider | null = null;
  let loadedAt = 0;
  let loadPromise: Promise<void> | null = null;

  const provider = (): TariffProvider =>
    useTelegram().isTelegramMiniApp ? "telegram_stars" : "yookassa";

  function loadTariffs(force = false): Promise<void> {
    const p = provider();
    const fresh =
      tariffs.value.length > 0 &&
      loadedProvider === p &&
      Date.now() - loadedAt < TARIFF_TTL_MS;

    if (fresh && !force) return Promise.resolve();
    if (loadPromise) return loadPromise;

    if (!tariffs.value.length) isLoading.value = true;
    loadError.value = false;

    loadPromise = (async () => {
      try {
        const data = await getTariffs(p);
        tariffs.value = data.items;
        activeDiscount.value = data.active_discount;
        loadedProvider = p;
        loadedAt = Date.now();
      } catch {
        loadError.value = true;
      } finally {
        isLoading.value = false;
        loadPromise = null;
      }
    })();
    return loadPromise;
  }

  /** Discount from promo code → prices updated locally; server re-validates on payment. */
  function applyDiscountLocally(d: ActiveDiscount) {
    activeDiscount.value = d;
    tariffs.value = tariffs.value.map((t) => {
      const base = t.original_cost ?? t.cost;
      const cost = Math.max(
        1,
        Math.round((base * (100 - d.discount_percent)) / 100),
      );
      return {
        ...t,
        cost,
        original_cost: cost < base ? base : undefined,
        discount_percent: d.discount_percent,
      };
    });
  }

  return {
    tariffs,
    activeDiscount,
    isLoading,
    loadError,
    loadTariffs,
    applyDiscountLocally,
  };
});
