<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useTariffStore } from "@/store/tariff";
import { useUserStore } from "@/store/user";
import {
  createPayment,
  createStarsPayment,
  getPaymentStatus,
} from "@/api/tariffApi";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import TariffCard from "@/components/TariffCard.vue";
import type { Tariff } from "@/types";

const tariffStore = useTariffStore();
const userStore = useUserStore();
const { isTelegramMiniApp, openInvoice } = useTelegram();
const { showToast } = useToast();

const isPaying = ref(false);

onMounted(() => {
  tariffStore.loadTariffs();
});

const waitForStarsPayment = async (transactionId: string): Promise<boolean> => {
  for (let i = 0; i < 6; i++) {
    try {
      const { status } = await getPaymentStatus(transactionId);
      if (status === "success") return true;
      if (status === "failed") return false;
    } catch {
    }
    await new Promise((resolve) => setTimeout(resolve, 450));
  }
  return false;
};

const handleSelectTariff = async (tariff: Tariff) => {
  if (isPaying.value) return;
  isPaying.value = true;

  try {
    if (isTelegramMiniApp) {
      const res = await createStarsPayment(tariff.id);
      const status = await openInvoice(res.invoice_url);

      if (status === "paid") {
        const confirmed = await waitForStarsPayment(res.transaction_id);
        await userStore.fetchUser();
        if (confirmed) {
          showToast(`Баланс пополнен на ${tariff.reward} 💎`, "success");
        } else {
          showToast("Платёж обрабатывается, баланс скоро обновится", "success");
        }
      } else if (status === "failed") {
        showToast("Оплата не прошла", "error");
      }
    } else {
      const res = await createPayment(tariff.id);
      window.location.href = res.payment_url;
    }
  } catch (e) {
    showToast("Ошибка при создании платежа", "error");
  } finally {
    isPaying.value = false;
  }
};
</script>

<template>
  <div class="store-container">
    <div
      v-if="tariffStore.isLoading && tariffStore.tariffs.length === 0"
      class="loader"
    >
      <div class="spinner"></div>
    </div>

    <div v-else class="tariffs-grid">
      <TariffCard
        v-for="(t, index) in tariffStore.tariffs"
        :key="t.id"
        :tariff="t"
        :isPopular="index === 1"
        @select="handleSelectTariff"
      />
    </div>
  </div>
</template>

<style scoped>
.store-container {
  padding: 16px;
  height: 100%;
  overflow-y: auto;
}
.tariffs-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding-bottom: 20px;
}
.loader {
  display: flex;
  justify-content: center;
  padding-top: 100px;
}
.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>