<script setup lang="ts">
import { ref } from "vue";
import { useUserStore } from "@/store/user";
import { useTariffStore } from "@/store/tariff";
import { useToast } from "@/composables/useToast";
import AppIcon from "./AppIcon.vue";
import CurrencyMark from "./CurrencyMark.vue";

defineProps<{
  compact?: boolean;
}>();

const emit = defineEmits<{
  (e: "redeemed"): void;
}>();

const userStore = useUserStore();
const tariffStore = useTariffStore();
const { showToast } = useToast();

const promoCode = ref("");
const isRedeeming = ref(false);
const statusMsg = ref<{ text: string; isError: boolean } | null>(null);

const handleRedeem = async () => {
  const trimmed = promoCode.value.trim();
  if (!trimmed || isRedeeming.value) return;

  isRedeeming.value = true;
  statusMsg.value = null;

  try {
    const res = await userStore.applyPromocode(trimmed);
    promoCode.value = "";
    statusMsg.value = { text: res.message, isError: false };
    showToast(res.message, "success");
    if (res.discount_percent > 0) {
      await tariffStore.loadTariffs(true);
    }
    emit("redeemed");
  } catch (e: unknown) {
    const msg =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Промокод не найден или истёк";
    statusMsg.value = { text: msg, isError: true };
    showToast(msg, "error");
  } finally {
    isRedeeming.value = false;
  }
};
</script>

<template>
  <section class="rewards-hub" :class="{ compact }">
    <div class="daily-row">
      <div class="daily-info">
        <div class="icon-box bonus">
          <AppIcon name="gift" :size="18" />
        </div>
        <div class="daily-text">
          <div class="row-title">Ежедневная награда</div>
          <div class="row-sub">
            <template v-if="userStore.canClaimBonus">
              Доступно +100 <CurrencyMark :size="12" /> прямо сейчас
            </template>
            <template v-else> Сегодня уже получено </template>
          </div>
        </div>
      </div>

      <button
        type="button"
        class="daily-btn"
        :class="{ available: userStore.canClaimBonus }"
        :disabled="!userStore.canClaimBonus"
        @click="userStore.claimDailyBonus"
      >
        <template v-if="userStore.canClaimBonus">
          <span>+100</span>
          <CurrencyMark :size="13" />
        </template>
        <template v-else>
          <AppIcon name="check" :size="15" />
          <span>Забрано</span>
        </template>
      </button>
    </div>

    <div class="divider"></div>

    <div class="promo-zone">
      <div class="promo-header">
        <AppIcon name="ticket" :size="16" class="promo-ico" />
        <span>Промокод на баланс или скидку</span>
      </div>

      <form class="promo-form" @submit.prevent="handleRedeem">
        <input
          v-model="promoCode"
          type="text"
          placeholder="Введите код..."
          autocomplete="off"
          autocapitalize="characters"
        />
        <button
          type="submit"
          class="promo-submit"
          :disabled="!promoCode.trim() || isRedeeming"
        >
          {{ isRedeeming ? "..." : "Активировать" }}
        </button>
      </form>

      <p
        v-if="statusMsg"
        class="promo-feedback"
        :class="{ error: statusMsg.isError }"
      >
        {{ statusMsg.text }}
      </p>

      <div
        v-if="
          userStore.currentUser?.active_discount || tariffStore.activeDiscount
        "
        class="active-discount-pill"
      >
        <AppIcon name="sparkles" :size="14" />
        <span>
          Скидка -{{
            (
              tariffStore.activeDiscount ||
              userStore.currentUser?.active_discount
            )?.discount_percent
          }}% по коду
          <strong>{{
            (
              tariffStore.activeDiscount ||
              userStore.currentUser?.active_discount
            )?.code
          }}</strong>
          применена к ценам
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rewards-hub {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: var(--shadow-card);
}

.daily-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.daily-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.icon-box.bonus {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  background: var(--accent-soft);
  color: var(--accent-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.daily-text {
  min-width: 0;
}

.row-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.row-sub {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
}

.daily-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 13px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.daily-btn.available {
  background: var(--accent-gradient);
  border-color: transparent;
  color: var(--text-on-accent);
  cursor: pointer;
  box-shadow: 0 4px 14px var(--accent-glow);
}

.divider {
  height: 1px;
  background: var(--border-subtle);
}

.promo-zone {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.promo-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
}

.promo-ico {
  color: var(--accent-primary);
}

.promo-form {
  display: flex;
  gap: 8px;
}

.promo-form input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
  transition: border-color 0.15s ease;
}

.promo-form input:focus {
  border-color: var(--accent-primary);
}

.promo-submit {
  height: 40px;
  padding: 0 14px;
  border-radius: var(--radius-md);
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.promo-submit:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.promo-feedback {
  font-size: 12px;
  color: var(--success);
  font-weight: 600;
}

.promo-feedback.error {
  color: var(--danger);
}

.active-discount-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.28);
  color: var(--success);
  font-size: 12px;
  line-height: 1.3;
}
</style>
