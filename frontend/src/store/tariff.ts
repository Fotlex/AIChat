import { defineStore } from "pinia";
import { ref } from "vue";
import type { ActiveDiscount, Tariff } from "@/types";
import { getTariffs, type TariffProvider } from "@/api";
import { useTelegram } from "@/composables/useTelegram";

export const useTariffStore = defineStore("tariffs", () => {
  const tariffs = ref<Tariff[]>([]);
  const activeDiscount = ref<ActiveDiscount | null>(null);
  const isLoading = ref<boolean>(false);
  const loadedProvider = ref<TariffProvider | null>(null);

  async function loadTariffs(force = false) {
    const { isTelegramMiniApp } = useTelegram();
    const provider: TariffProvider = isTelegramMiniApp
      ? "telegram_stars"
      : "yookassa";

    if (
      tariffs.value.length > 0 &&
      loadedProvider.value === provider &&
      !force
    ) {
      getTariffs(provider)
        .then((data) => {
          tariffs.value = data.items;
          activeDiscount.value = data.active_discount;
        })
        .catch(() => {});
      return;
    }

    isLoading.value = true;
    try {
      const data = await getTariffs(provider);
      tariffs.value = data.items;
      activeDiscount.value = data.active_discount;
      loadedProvider.value = provider;
    } catch (e: any) {
      console.error("Ошибка загрузки тарифов", e);
    } finally {
      isLoading.value = false;
    }
  }

  return { tariffs, activeDiscount, isLoading, loadTariffs };
});