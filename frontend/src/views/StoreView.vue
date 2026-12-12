<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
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
import { formatAmount } from "@/utils/format";
import PackCard from "@/components/wallet/PackCard.vue";
import BonusPanel from "@/components/wallet/BonusPanel.vue";
import CodeRedeem from "@/components/wallet/CodeRedeem.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

defineOptions({ name: "WalletView" });

const POLL_DELAYS = [
  1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000,
];

const tariffStore = useTariffStore();
const userStore = useUserStore();
const { isTelegramMiniApp, openInvoice, haptic } = useTelegram();
const { showToast } = useToast();

const buyingId = ref<number | null>(null);

onMounted(() => {
  void tariffStore.loadTariffs();
});

const sorted = computed(() =>
  tariffStore.tariffs.slice().sort((a, b) => a.reward - b.reward),
);

const unit = (t: Tariff) => t.cost / Math.max(1, t.reward);

const bestId = computed<number | null>(() => {
  const list = sorted.value;
  if (list.length < 2) return null;
  let best = list[0]!;
  for (const t of list) if (unit(t) < unit(best)) best = t;
  return best.id;
});

const worstUnit = computed(() =>
  sorted.value.reduce((max, t) => Math.max(max, unit(t)), 0),
);

const gainOf = (t: Tariff): number | null => {
  if (!worstUnit.value) return null;
  const g = Math.round((worstUnit.value / unit(t) - 1) * 100);
  return g >= 5 ? g : null;
};

const tierOf = (i: number) =>
  Math.min(3, 1 + Math.floor((i * 3) / Math.max(1, sorted.value.length)));

const replies = computed(() => {
  const cost = userStore.activeLlm?.cost_per_request;
  return cost ? Math.floor(userStore.balance / cost) : null;
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll(transactionId: string) {
  for (const delay of POLL_DELAYS) {
    await sleep(delay);
    try {
      const res = (await getPaymentStatus(transactionId)) as {
        status: "pending" | "success" | "failed";
        balance?: number;
      };
      if (res.status === "success") {
        const u = userStore.currentUser;
        if (u && typeof res.balance === "number") u.balance = res.balance;
        else await userStore.fetchUser(true);
        haptic("success");
        showToast("Оплата прошла — кристаллы начислены", "success");
        return;
      }
      if (res.status === "failed") {
        showToast("Оплата не завершена", "error");
        return;
      }
    } catch {
      return;
    }
  }
  showToast("Платёж ещё обрабатывается — баланс обновится сам", "info");
}

async function buy(t: Tariff) {
  if (buyingId.value !== null) return;
  buyingId.value = t.id;
  haptic("medium");

  const useStars = isTelegramMiniApp || t.currency === "XTR";
  const win = useStars ? null : window.open("", "_blank");

  try {
    if (useStars) {
      const res = await createStarsPayment(t.id);
      const status = await openInvoice(res.invoice_url);
      if (status === "paid") void poll(res.transaction_id);
      else if (status === "failed")
        showToast("Оплата в Telegram не прошла", "error");
    } else {
      const res = await createPayment(t.id);
      if (win) {
        win.opener = null;
        win.location.href = res.payment_url;
      } else {
        window.location.href = res.payment_url;
      }
      void poll(res.transaction_id);
    }
  } catch (e: unknown) {
    win?.close();
    showToast(
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось создать платёж",
      "error",
    );
  } finally {
    buyingId.value = null;
  }
}
</script>

<template>
  <div class="wallet page-in">
    <div class="scroll scroll-y">
      <div class="frame">
        <div class="col">
          <section class="hero">
            <span class="eyebrow">Баланс</span>
            <CurrencyBadge :amount="userStore.balance" size="lg" />
            <p v-if="replies !== null" class="hero-sub">
              ≈ {{ formatAmount(replies) }} ответов на модели «{{
                userStore.activeLlm?.name
              }}»
            </p>
            <span class="rail">
              <AppIcon name="bolt" :size="13" />
              {{
                isTelegramMiniApp
                  ? "Оплата через Telegram Stars"
                  : "Карта или СБП"
              }}
            </span>
          </section>

          <BonusPanel />
          <CodeRedeem />
        </div>

        <section class="col packs" aria-label="Пакеты кристаллов">
          <div class="packs-head">
            <h2 class="display">Пополнить</h2>
            <span v-if="tariffStore.activeDiscount" class="disc">
              −{{ tariffStore.activeDiscount.discount_percent }}%
            </span>
          </div>

          <div v-if="tariffStore.isLoading" class="pack-skeletons">
            <div v-for="n in 4" :key="n" class="skeleton sk"></div>
          </div>

          <div
            v-else-if="tariffStore.loadError && !sorted.length"
            class="state"
          >
            <p>Не удалось загрузить пакеты</p>
            <button
              type="button"
              class="btn btn-soft btn-sm"
              @click="tariffStore.loadTariffs(true)"
            >
              <AppIcon name="refresh" :size="15" />
              Повторить
            </button>
          </div>

          <p v-else-if="!sorted.length" class="state">Пакеты скоро появятся</p>

          <div v-else class="pack-list">
            <PackCard
              v-for="(t, i) in sorted"
              :key="t.id"
              :tariff="t"
              :tier="tierOf(i)"
              :best="t.id === bestId"
              :gain="gainOf(t)"
              :busy="buyingId === t.id"
              :disabled="buyingId !== null && buyingId !== t.id"
              @buy="buy"
            />
          </div>

          <p class="fine">
            Кристаллы не сгорают. Списываются только за ответы персонажей и
            создание героев.
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wallet {
  height: 100%;
  overflow: hidden;
}

.scroll {
  height: 100%;
  padding: 4px 16px var(--dock-space, 24px);
}

.frame {
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.col {
  display: flex;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.hero {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 18px;
  border-radius: var(--r-xl);
  background:
    radial-gradient(
      120% 90% at 100% 0%,
      var(--c-accent-soft) 0%,
      transparent 60%
    ),
    var(--c-s1);
  border: 1px solid var(--c-line);
  overflow: hidden;
}

.hero-sub {
  font-size: 13px;
  color: var(--c-text-2);
}

.rail {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: var(--r-pill);
  background: var(--c-s2);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-text-2);
}

.packs {
  gap: 10px;
}

.packs-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.packs-head h2 {
  font-size: 24px;
}

.disc {
  height: 24px;
  padding: 0 9px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  color: var(--c-success);
  font-size: 12px;
  font-weight: 800;
}

.pack-list,
.pack-skeletons {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sk {
  height: 92px;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 36px 16px;
  text-align: center;
  color: var(--c-text-2);
  font-size: 14px;
}

.fine {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--c-text-3);
}

@media (min-width: 900px) {
  .frame {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    align-items: start;
    gap: 28px;
  }
}
</style>
