<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useUserStore } from "@/store/user";
import { useAuthStore } from "@/store/auth";
import { useTelegram } from "@/composables/useTelegram";
import { useToast } from "@/composables/useToast";
import { copyText } from "@/utils/clipboard";
import { DAILY_BONUS, REFERRAL_BONUS } from "@/constants";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const userStore = useUserStore();
const authStore = useAuthStore();
const { openLink } = useTelegram();
const { showToast } = useToast();

const burst = ref(0);
const copied = ref(false);
let burstTimer: ReturnType<typeof setTimeout> | undefined;
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const canClaim = computed(() => userStore.canClaimBonus);

const referralLink = computed(() => {
  const base = authStore.botUrl || import.meta.env.VITE_TELEGRAM_BOT_LINK;
  const id = userStore.currentUser?.id;
  return id && base ? `${base}?startapp=ref_${id}` : "";
});

const shortLink = computed(() =>
  referralLink.value.replace(/^https?:\/\//, ""),
);

onMounted(() => {
  void authStore.fetchWebConfig();
});

onBeforeUnmount(() => {
  clearTimeout(burstTimer);
  clearTimeout(copyTimer);
});

async function claim() {
  const reward = await userStore.claimDailyBonus();
  if (!reward) return;
  burst.value = reward;
  clearTimeout(burstTimer);
  burstTimer = setTimeout(() => (burst.value = 0), 1100);
}

async function copy() {
  if (!referralLink.value) return;
  const ok = await copyText(referralLink.value);
  if (!ok) {
    showToast("Не удалось скопировать", "error");
    return;
  }
  copied.value = true;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => (copied.value = false), 1800);
}

function share() {
  if (!referralLink.value) return;
  const text = "Заходи в AIChat — персонажи, которые правда отвечают";
  openLink(
    `https://t.me/share/url?url=${encodeURIComponent(referralLink.value)}&text=${encodeURIComponent(text)}`,
  );
}
</script>

<template>
  <section class="bonus" aria-label="Бонусы">
    <div class="eyebrow">Бонусы</div>

    <div class="card daily" :class="{ ready: canClaim }">
      <span class="ico">
        <AppIcon name="gift" :size="22" />
      </span>
      <div class="txt">
        <span class="t">Ежедневная награда</span>
        <span class="s">
          {{ canClaim ? "Доступна прямо сейчас" : "Получено — новая завтра" }}
        </span>
      </div>
      <button
        type="button"
        class="btn btn-sm"
        :class="canClaim ? 'btn-primary' : 'btn-soft'"
        :disabled="!canClaim || userStore.isClaiming"
        @click="claim"
      >
        <template v-if="canClaim">
          +{{ DAILY_BONUS }}
          <CurrencyMark :size="13" />
        </template>
        <template v-else>
          <AppIcon name="check" :size="14" :stroke="2.4" />
          Готово
        </template>
      </button>
      <span v-if="burst" class="burst" aria-hidden="true">
        +{{ burst }}
        <CurrencyMark :size="16" />
      </span>
    </div>

    <div class="card ref">
      <div class="ref-head">
        <span class="ico">
          <AppIcon name="users" :size="21" />
        </span>
        <div class="txt">
          <span class="t">Пригласить друга</span>
          <span class="s">
            +{{ REFERRAL_BONUS }}
            <CurrencyMark :size="12" />
            за каждого, кто начнёт диалог
          </span>
        </div>
        <span class="count" :title="'Приглашено'">
          {{ userStore.currentUser?.referrals_count ?? 0 }}
        </span>
      </div>

      <div v-if="referralLink" class="link-row">
        <button type="button" class="link" @click="copy">
          <span class="link-text">{{ shortLink }}</span>
          <AppIcon :name="copied ? 'check' : 'copy'" :size="15" />
        </button>
        <button type="button" class="btn btn-primary btn-sm" @click="share">
          <AppIcon name="share" :size="15" />
          Позвать
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bonus {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card {
  position: relative;
  padding: 14px;
  border-radius: var(--r-lg);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
}

.daily {
  display: flex;
  align-items: center;
  gap: 12px;
}

.daily.ready {
  border-color: var(--c-accent-line);
}

.ico {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-s2);
  color: var(--c-text-2);
}

.daily.ready .ico {
  background: var(--c-accent-soft);
  color: var(--c-accent);
}

.txt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.t {
  font-size: 15px;
  font-weight: 700;
}

.s {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--c-text-2);
}

.burst {
  position: absolute;
  right: 22px;
  top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 18px;
  font-weight: 900;
  color: var(--c-accent);
  pointer-events: none;
  animation: burst 1.1s var(--ease-out) forwards;
}

@keyframes burst {
  0% {
    opacity: 0;
    transform: translate3d(0, 10px, 0) scale(0.8);
  }
  25% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1.05);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, -26px, 0) scale(1);
  }
}

.ref {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ref-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.count {
  min-width: 36px;
  height: 30px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  color: var(--c-success);
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.link-row {
  display: flex;
  gap: 8px;
}

.link {
  flex: 1;
  min-width: 0;
  height: 34px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: var(--r-sm);
  background: var(--c-s2);
  color: var(--c-text-2);
  font-size: 12.5px;
  font-weight: 600;
}

.link-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}
</style>
