<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useTariffStore } from "@/store/tariff";
import { useUserStore } from "@/store/user";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import {
  createPayment,
  createStarsPayment,
  getPaymentStatus,
} from "@/api/tariffApi";
import type { Tariff } from "@/types";
import TariffCard from "@/components/TariffCard.vue";
import RewardsHub from "@/components/ui/RewardsHub.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const tariffStore = useTariffStore();
const userStore = useUserStore();
const { isTelegramMiniApp, openInvoice } = useTelegram();
const { showToast } = useToast();

const isBuying = ref(false);

onMounted(() => {
  tariffStore.loadTariffs();
});

const featuredTariff = computed(() => {
  const list = tariffStore.tariffs;
  if (list.length === 0) return null;
  return list[1] ?? list[0] ?? null;
});

const regularTariffs = computed(() => {
  const feat = featuredTariff.value;
  if (!feat) return [];
  return tariffStore.tariffs.filter((t) => t.id !== feat.id);
});

const pollPaymentStatus = async (transactionId: string) => {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await getPaymentStatus(transactionId);
      if (res.status === "success") {
        await userStore.fetchUser(true);
        showToast("Оплата прошла! Кристаллы начислены", "success");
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
  } catch (e: unknown) {
    const msg =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось создать платёж";
    showToast(msg, "error");
  } finally {
    isBuying.value = false;
  }
};
</script>

<template>
  <div class="store-container">
    <section class="balance-hero">
      <div class="hero-left">
        <span class="hero-label">Ваш баланс</span>
        <div class="hero-value">
          <CurrencyMark :size="24" />
          <span>{{ userStore.balance }}</span>
        </div>
      </div>

      <div class="rail-pill">
        {{ isTelegramMiniApp ? "Telegram Stars" : "Карта / СБП" }}
      </div>
    </section>

    <RewardsHub />

    <section class="tiers-section">
      <div class="section-heading">Пакеты пополнения</div>

      <div v-if="tariffStore.isLoading" class="loader">
        <div class="spinner"></div>
      </div>

      <div v-else-if="tariffStore.tariffs.length === 0" class="empty-state">
        Тарифы скоро появятся
      </div>

      <div v-else class="tiers-stack">
        <TariffCard
          v-if="featuredTariff"
          :tariff="featuredTariff"
          featured
          @select="handleBuy"
        />

        <div v-if="regularTariffs.length > 0" class="tariffs-grid">
          <TariffCard
            v-for="tariff in regularTariffs"
            :key="tariff.id"
            :tariff="tariff"
            @select="handleBuy"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.store-container {
  padding: 14px 14px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.balance-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: var(--radius-xl);
  background:
    linear-gradient(125deg, var(--accent-soft) 0%, transparent 70%),
    var(--bg-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-card);
}

.hero-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
}

.hero-value {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.6px;
}

.rail-pill {
  padding: 7px 12px;
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-primary);
}

.tiers-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-heading {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.7px;
  color: var(--text-muted);
  padding-left: 2px;
}

.tiers-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tariffs-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 720px) {
  .tariffs-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.empty-state {
  color: var(--text-secondary);
  text-align: center;
  padding: 40px 16px;
  font-size: 14px;
}

.loader {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--border-strong);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
