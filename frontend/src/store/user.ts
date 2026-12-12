import { defineStore } from "pinia";
import { computed, ref, shallowRef } from "vue";
import type { LlmModel, RedeemPromocodeResponse, User } from "@/types";
import {
  claimDailyBonusApi,
  getBootstrap,
  getUser,
  redeemPromocode,
  updatePreferredLLm,
  updateProfile,
} from "@/api";
import { useToast } from "@/composables/useToast";
import { useTelegram } from "@/composables/useTelegram";
import { useTariffStore } from "./tariff";
import { DAILY_BONUS } from "@/constants";

const USER_TTL_MS = 30_000;

export const useUserStore = defineStore("user", () => {
  const { showToast } = useToast();
  const { haptic } = useTelegram();

  const currentUser = ref<User | null>(null);
  const llms = shallowRef<LlmModel[]>([]);
  const isBootstrapped = ref(false);
  const isLoading = ref(false);
  const isClaiming = ref(false);

  let bootPromise: Promise<void> | null = null;
  let userPromise: Promise<void> | null = null;
  let userLoadedAt = 0;

  const balance = computed(() => currentUser.value?.balance ?? 0);
  const canClaimBonus = computed(
    () => currentUser.value?.can_claim_daily_bonus ?? false,
  );
  const activeLlm = computed<LlmModel | null>(
    () =>
      llms.value.find((m) => m.id === currentUser.value?.preferred_llm_id) ??
      llms.value[0] ??
      null,
  );

  /** One request on app start: user + models. Idempotent & deduplicated. */
  function bootstrap(force = false): Promise<void> {
    if (isBootstrapped.value && !force) return Promise.resolve();
    if (bootPromise) return bootPromise;

    bootPromise = (async () => {
      isLoading.value = true;
      try {
        const data = await getBootstrap();
        currentUser.value = data.user;
        llms.value = data.llms;
        isBootstrapped.value = true;
        userLoadedAt = Date.now();
      } catch {
      } finally {
        isLoading.value = false;
        bootPromise = null;
      }
    })();
    return bootPromise;
  }

  /** @deprecated legacy name (ChatView) — models now come from bootstrap */
  const loadSettingsInfo = () => bootstrap();

  /** Fallback sync only — balance normally comes from mutation responses. */
  function fetchUser(force = false): Promise<void> {
    if (!isBootstrapped.value) return bootstrap();
    if (!force && Date.now() - userLoadedAt < USER_TTL_MS)
      return Promise.resolve();
    if (userPromise) return userPromise;

    userPromise = (async () => {
      try {
        const fresh = await getUser();
        currentUser.value = { ...currentUser.value, ...fresh };
        userLoadedAt = Date.now();
      } catch {
      } finally {
        userPromise = null;
      }
    })();
    return userPromise;
  }

  async function claimDailyBonus(): Promise<number> {
    const u = currentUser.value;
    if (!u || !u.can_claim_daily_bonus || isClaiming.value) return 0;

    isClaiming.value = true;
    try {
      const res = await claimDailyBonusApi();
      const reward = res.reward ?? DAILY_BONUS;
      u.balance =
        typeof res.balance === "number" ? res.balance : u.balance + reward;
      u.can_claim_daily_bonus = false;
      haptic("success");
      return reward;
    } catch {
      u.can_claim_daily_bonus = false;
      showToast("Награда уже получена сегодня", "error");
      return 0;
    } finally {
      isClaiming.value = false;
    }
  }

  async function selectLlm(llmId: number): Promise<boolean> {
    const u = currentUser.value;
    const prevId = u?.preferred_llm_id ?? null;
    if (prevId === llmId) return true;

    if (u) u.preferred_llm_id = llmId;
    try {
      await updatePreferredLLm(llmId);
      haptic("light");
      return true;
    } catch {
      if (u) u.preferred_llm_id = prevId;
      showToast("Не удалось сменить модель", "error");
      return false;
    }
  }

  /** One field for both kinds of codes: crystals and/or discount. */
  async function applyCode(raw: string): Promise<RedeemPromocodeResponse> {
    const res = await redeemPromocode(raw.trim());
    const u = currentUser.value;

    if (u) {
      if (typeof res.balance === "number") u.balance = res.balance;
      else if (res.reward > 0) u.balance += res.reward;
      if (res.discount_percent > 0) {
        u.active_discount = {
          code: res.code,
          discount_percent: res.discount_percent,
        };
      }
    }
    if (res.discount_percent > 0) {
      useTariffStore().applyDiscountLocally({
        code: res.code,
        discount_percent: res.discount_percent,
      });
    }
    haptic("success");
    return res;
  }

  async function updateUsername(name: string): Promise<void> {
    const res = await updateProfile(name);
    if (currentUser.value) currentUser.value.username = res.username ?? name;
  }

  return {
    currentUser,
    llms,
    isBootstrapped,
    isLoading,
    isClaiming,
    balance,
    canClaimBonus,
    activeLlm,
    bootstrap,
    loadSettingsInfo,
    fetchUser,
    claimDailyBonus,
    selectLlm,
    applyCode,
    updateUsername,
  };
});
