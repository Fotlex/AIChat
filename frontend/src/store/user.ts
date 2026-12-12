import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type {
  Character,
  LlmModel,
  RedeemPromocodeResponse,
  SettingsInfoResponse,
  User,
} from "@/types";
import {
  claimDailyBonusApi,
  getSettingsInfo,
  getUser,
  redeemPromocode,
  updatePreferredLLm,
} from "@/api";
import { useToast } from "@/composables/useToast";
import { useTelegram } from "@/composables/useTelegram";

const SETTINGS_TTL_MS = 60_000;

export const useUserStore = defineStore("user", () => {
  const currentUser = ref<User | null>(null);
  const isLoading = ref(false);
  const { showToast } = useToast();
  const { haptic } = useTelegram();

  const llms = ref<LlmModel[]>([]);
  const myCharacters = ref<Character[]>([]);
  const isSettingsLoaded = ref(false);
  const settingsLoadedAt = ref(0);

  let fetchUserPromise: Promise<void> | null = null;
  let settingsPromise: Promise<void> | null = null;

  const balance = computed(() => currentUser.value?.balance ?? 0);
  const canClaimBonus = computed(
    () => currentUser.value?.can_claim_daily_bonus ?? false,
  );
  const activeLlm = computed(
    () =>
      llms.value.find((m) => m.id === currentUser.value?.preferred_llm_id) ??
      llms.value[0] ??
      null,
  );

  async function fetchUser(force = false): Promise<void> {
    if (fetchUserPromise) return fetchUserPromise;
    if (currentUser.value && !force && isLoading.value) return;

    fetchUserPromise = (async () => {
      isLoading.value = true;
      try {
        const userData = await getUser();
        const llmId = currentUser.value?.preferred_llm_id;
        const activeDiscount = currentUser.value?.active_discount;
        currentUser.value = {
          ...userData,
          preferred_llm_id: userData.preferred_llm_id ?? llmId,
          active_discount: userData.active_discount ?? activeDiscount,
        };
      } catch {
        // handled by apiClient interceptor
      } finally {
        isLoading.value = false;
        fetchUserPromise = null;
      }
    })();

    return fetchUserPromise;
  }

  async function claimDailyBonus() {
    if (!currentUser.value || !currentUser.value.can_claim_daily_bonus) return;

    try {
      const status = await claimDailyBonusApi();
      if (status === 204 || status === 200) {
        currentUser.value.balance += 100;
        currentUser.value.can_claim_daily_bonus = false;
        haptic("success");
        showToast("Ежедневная награда получена: +100", "success");
      }
    } catch {
      currentUser.value.can_claim_daily_bonus = false;
      showToast("Награда уже получена сегодня", "error");
    }
  }

  function applySettingsData(data: SettingsInfoResponse) {
    llms.value = data.llms;
    myCharacters.value = data.my_characters;
    if (currentUser.value) {
      currentUser.value.preferred_llm_id = data.user.preferred_llm_id;
      currentUser.value.username = data.user.username;
      currentUser.value.referrals_count = data.user.referrals_count;
      currentUser.value.active_discount = data.user.active_discount ?? null;
    }
    settingsLoadedAt.value = Date.now();
  }

  async function loadSettingsInfo(force = false): Promise<void> {
    const isFresh =
      isSettingsLoaded.value &&
      Date.now() - settingsLoadedAt.value < SETTINGS_TTL_MS;

    if (isFresh && !force) return;
    if (settingsPromise) return settingsPromise;

    settingsPromise = (async () => {
      try {
        if (!currentUser.value) {
          await fetchUser();
        }
        const data = await getSettingsInfo();
        applySettingsData(data);
        isSettingsLoaded.value = true;
      } catch {
        // ignore
      } finally {
        settingsPromise = null;
      }
    })();

    return settingsPromise;
  }

  async function selectLlm(llmId: number): Promise<boolean> {
    const prevId = currentUser.value?.preferred_llm_id ?? null;
    if (prevId === llmId) return true;

    if (currentUser.value) {
      currentUser.value.preferred_llm_id = llmId;
    }
    try {
      await updatePreferredLLm(llmId);
      haptic("light");
      return true;
    } catch {
      if (currentUser.value) {
        currentUser.value.preferred_llm_id = prevId;
      }
      showToast("Не удалось сменить модель", "error");
      return false;
    }
  }

  async function applyPromocode(
    code: string,
  ): Promise<RedeemPromocodeResponse> {
    const res = await redeemPromocode(code.trim());
    haptic("success");
    if (res.reward > 0) {
      await fetchUser(true);
    }
    if (res.discount_percent > 0) {
      await loadSettingsInfo(true);
    }
    return res;
  }

  return {
    currentUser,
    isLoading,
    balance,
    canClaimBonus,
    activeLlm,
    llms,
    myCharacters,
    isSettingsLoaded,
    fetchUser,
    claimDailyBonus,
    loadSettingsInfo,
    selectLlm,
    applyPromocode,
  };
});
