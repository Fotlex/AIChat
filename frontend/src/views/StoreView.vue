<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useTariffStore } from "@/store/tariff";
import { useUserStore } from "@/store/user";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import {
  createPayment,
  createStarsPayment,
  getPaymentStatus,
} from "@/api/tariffApi";
import { redeemPromocode } from "@/api/userApi";
import type { Tariff } from "@/types";
import TariffCard from "@/components/TariffCard.vue";

const tariffStore = useTariffStore();
const userStore = useUserStore();
const { isTelegramMiniApp, openInvoice } = useTelegram();
const { showToast } = useToast();

const promoCode = ref("");
const isRedeeming = ref(false);
const isBuying = ref(false);

onMounted(() => {
  tariffStore.loadTariffs();
});

const handlePromo = async () => {
  if (!promoCode.value.trim() || isRedeeming.value) return;
  isRedeeming.value = true;
  try {
    const res = await redeemPromocode(promoCode.value.trim());
    showToast(res.message, "success");
    promoCode.value = "";
    if (res.reward > 0) {
      await userStore.fetchUser();
    }
    if (res.discount_percent > 0) {
      await Promise.all([
        tariffStore.loadTariffs(true),
        userStore.loadSettingsInfo(true),
      ]);
    }
  } catch (e: any) {
    showToast(e.response?.data?.error || "Неверный промокод", "error");
  } finally {
    isRedeeming.value = false;
  }
};

const pollPaymentStatus = async (transactionId: string) => {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await getPaymentStatus(transactionId);
      if (res.status === "success") {
        await userStore.fetchUser();
        showToast("Оплата прошла успешно! Кристаллы начислены 💎", "success");
        return;
      }
      if (res.status === "failed") {
        showToast("Оплата не была завершена", "error");
        return;
      }
    } catch {
      break;
    }
  }
};

const handleBuy = async (tariff: Tariff) => {
  if (isBuying.value) return;
  isBuying.value = true;
  try {
    if (isTelegramMiniApp || tariff.currency === "XTR") {
      const res = await createStarsPayment(tariff.id);
      const status = await openInvoice(res.invoice_url);
      if (status === "paid") {
        await pollPaymentStatus(res.transaction_id);
      } else if (status === "failed") {
        showToast("Ошибка оплаты в Telegram", "error");
      }
    } else {
      const res = await createPayment(tariff.id);
      window.open(res.payment_url, "_blank", "noopener,noreferrer");
      pollPaymentStatus(res.transaction_id);
    }
  } catch (e: any) {
    showToast(e.response?.data?.error || "Не удалось создать платёж", "error");
  } finally {
    isBuying.value = false;
  }
};
</script>

<template>
  <div class="store-container">
    <div class="payment-method-banner">
      {{
        isTelegramMiniApp
          ? "⭐ Оплата через Telegram Stars"
          : "💳 Оплата картой / СБП"
      }}
    </div>

    <div v-if="tariffStore.activeDiscount" class="discount-banner">
      🎟️ Ваша скидка -{{ tariffStore.activeDiscount.discount_percent }}% ({{
        tariffStore.activeDiscount.code
      }}) применена к ценам!
    </div>

    <div class="store-promo-box">
      <input
        v-model="promoCode"
        placeholder="Есть промокод?"
        @keyup.enter="handlePromo"
      />
      <button @click="handlePromo" :disabled="!promoCode.trim() || isRedeeming">
        Применить
      </button>
    </div>

    <div v-if="tariffStore.isLoading" class="loader">
      <div class="spinner"></div>
    </div>

    <div v-else-if="tariffStore.tariffs.length === 0" class="empty-state">
      Тарифы скоро появятся
    </div>

    <div v-else class="tariffs-grid">
      <TariffCard
        v-for="(tariff, idx) in tariffStore.tariffs"
        :key="tariff.id"
        :tariff="tariff"
        :is-popular="idx === 1"
        @select="handleBuy"
      />
    </div>
  </div>
</template>

<style scoped>
.store-container {
  padding: 16px;
  height: 100%;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.payment-method-banner {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
}
.discount-banner {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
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
  min-width: 0;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 10px 14px;
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
}
.store-promo-box input:focus {
  border-color: var(--accent-primary);
}
.store-promo-box button {
  background: var(--accent-gradient);
  color: #fff;
  border: none;
  padding: 0 16px;
  border-radius: var(--radius-md);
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
  gap: 12px;
  padding-bottom: 20px;
}
.empty-state {
  color: var(--text-secondary);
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
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
