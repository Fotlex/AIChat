import { defineStore } from "pinia";
import { ref } from "vue";
import type { ActiveDiscount, Tariff } from "@/types";
import { getTariffs, type TariffProvider } from "@/api";
import { useTelegram } from "@/composables/useTelegram";

const TARIFF_TTL_MS = 60_000;

export const useTariffStore = defineStore("tariffs", () => {
  const tariffs = ref<Tariff[]>([]);
  const activeDiscount = ref<ActiveDiscount | null>(null);
  const isLoading = ref(false);
  const loadedProvider = ref<TariffProvider | null>(null);
  const loadedAt = ref(0);

  let loadPromise: Promise<void> | null = null;

  async function loadTariffs(force = false): Promise<void> {
    const { isTelegramMiniApp } = useTelegram();
    const provider: TariffProvider = isTelegramMiniApp
      ? "telegram_stars"
      : "yookassa";

    const isFresh =
      tariffs.value.length > 0 &&
      loadedProvider.value === provider &&
      Date.now() - loadedAt.value < TARIFF_TTL_MS;

    if (isFresh && !force) return;
    if (loadPromise) return loadPromise;

    const hasExisting =
      tariffs.value.length > 0 && loadedProvider.value === provider;
    if (!hasExisting) {
      isLoading.value = true;
    }

    loadPromise = (async () => {
      try {
        const data = await getTariffs(provider);
        tariffs.value = data.items;
        activeDiscount.value = data.active_discount;
        loadedProvider.value = provider;
        loadedAt.value = Date.now();
      } catch (e) {
        console.error("Ошибка загрузки тарифов", e);
      } finally {
        isLoading.value = false;
        loadPromise = null;
      }
    })();

    return loadPromise;
  }

  return { tariffs, activeDiscount, isLoading, loadTariffs };
});
