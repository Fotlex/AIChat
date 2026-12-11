<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTariffStore } from "@/store/tariff";
import { useUserStore } from "@/store/user";
import {
  createPayment,
  createStarsPayment,
  getPaymentStatus,
} from "@/api/tariffApi";
import { redeemPromocode } from "@/api/userApi";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import TariffCard from "@/components/TariffCard.vue";
import type { Tariff } from "@/types";

const route = useRoute();
const router = useRouter();
const tariffStore = useTariffStore();
const userStore = useUserStore();
const { isTelegramMiniApp, openInvoice } = useTelegram();
const { showToast } = useToast();

const isPaying = ref(false);
const isCheckingReturn = ref(false);
const promoCode = ref("");
const isRedeeming = ref(false);

const waitForPayment = async (
  transactionId: string,
  attempts = 8,
  delayMs = 600,
): Promise<"success" | "failed" | "pending"> => {
  for (let i = 0; i < attempts; i++) {
    try {
      const { status } = await getPaymentStatus(transactionId);
      if (status === "success" || status === "failed") {
        return status;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return "pending";
};

const handleRedeemPromo = async () => {
  const trimmed = promoCode.value.trim();
  if (!trimmed || isRedeeming.value) return;
  isRedeeming.value = true;

  try {
    const res = await redeemPromocode(trimmed);
    promoCode.value = "";
    showToast(res.message, "success");

    if (res.reward > 0) {
      await userStore.fetchUser();
    }
    if (res.discount_percent > 0) {
      await tariffStore.loadTariffs(true);
    }
    userStore.isSettingsLoaded = false;
  } catch (e: any) {
    showToast(e.response?.data?.error || "Ошибка активации промокода", "error");
  } finally {
    isRedeeming.value = false;
  }
};

onMounted(async () => {
  tariffStore.loadTariffs();

  const txId = route.query.tx;
  if (typeof txId === "string" && txId.trim()) {
    isCheckingReturn.value = true;
    try {
      const status = await waitForPayment(txId, 10, 800);
      await userStore.fetchUser();
      await tariffStore.loadTariffs(true);
      userStore.isSettingsLoaded = false;

      if (status === "success") {
        showToast("Оплата прошла успешно! Баланс пополнен 💎", "success");
      } else if (status === "failed") {
        showToast("Оплата не была завершена", "error");
      } else {
        showToast("Платёж обрабатывается, баланс скоро обновится", "success");
      }
    } finally {
      isCheckingReturn.value = false;
      router.replace({ query: {} });
    }
  }
});

const handleSelectTariff = async (tariff: Tariff) => {
  if (isPaying.value || isCheckingReturn.value) return;
  isPaying.value = true;

  try {
    if (isTelegramMiniApp) {
      const res = await createStarsPayment(tariff.id);
      const status = await openInvoice(res.invoice_url);

      if (status === "paid") {
        const confirmed = await waitForPayment(res.transaction_id, 6, 450);
        await userStore.fetchUser();
        await tariffStore.loadTariffs(true);
        userStore.isSettingsLoaded = false;
        if (confirmed === "success") {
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
  } catch {
    showToast("Ошибка при создании платежа", "error");
  } finally {
    isPaying.value = false;
  }
};
</script>

<template>
  <div class="store-container">
    <div class="payment-method-banner">
      {{
        isTelegramMiniApp
          ? "Оплата через Telegram Stars ⭐"
          : "Оплата картой или СБП через ЮKassa 💳"
      }}
    </div>

    <div v-if="tariffStore.activeDiscount" class="discount-banner">
      🎟️ Действует скидка
      <strong>-{{ tariffStore.activeDiscount.discount_percent }}%</strong>
      (промокод <code>{{ tariffStore.activeDiscount.code }}</code
      >) на следующую покупку
    </div>

    <div class="store-promo-box">
      <input
        v-model="promoCode"
        placeholder="Промокод на скидку или монеты"
        @keyup.enter="handleRedeemPromo"
      />
      <button
        @click="handleRedeemPromo"
        :disabled="!promoCode.trim() || isRedeeming"
      >
        {{ isRedeeming ? "..." : "Применить" }}
      </button>
    </div>

    <div
      v-if="
        (tariffStore.isLoading && tariffStore.tariffs.length === 0) ||
        isCheckingReturn
      "
      class="loader"
    >
      <div class="spinner"></div>
    </div>

    <div v-else-if="tariffStore.tariffs.length === 0" class="empty-state">
      Тарифы временно недоступны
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
.payment-method-banner {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.85);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
}
.discount-banner {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(52, 199, 89, 0.14);
  border: 1px solid rgba(52, 199, 89, 0.35);
  color: #d9ffe3;
  font-size: 13px;
  text-align: center;
}
.store-promo-box {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.store-promo-box input {
  flex: 1;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 10px 14px;
  color: #fff;
  font-size: 14px;
  outline: none;
}
.store-promo-box input:focus {
  border-color: #007aff;
}
.store-promo-box button {
  background: #007aff;
  color: #fff;
  border: none;
  padding: 0 16px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.store-promo-box button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.tariffs-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding-bottom: 20px;
}
.empty-state {
  color: #8e8e93;
  text-align: center;
  padding-top: 80px;
  font-size: 15px;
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