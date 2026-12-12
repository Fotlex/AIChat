import apiClient from "./apiClient";
import { runWithStub } from "./stubs";
import type {
  AuthorProfileResponse,
  BootstrapResponse,
  RedeemPromocodeResponse,
  SettingsInfoResponse,
  User,
} from "@/types";

export const getUser = async (): Promise<User> => {
  const response = await apiClient.get<User>("/users/me/");
  return response.data;
};

export const getSettingsInfo = async (): Promise<SettingsInfoResponse> => {
  const response = await apiClient.get<SettingsInfoResponse>(
    "/users/settings/info/",
  );
  return response.data;
};

export const getBootstrap = (): Promise<BootstrapResponse> =>
  runWithStub(
    async () => {
      const response = await apiClient.get<BootstrapResponse>("/bootstrap/");
      return response.data;
    },
    async () => {
      const [user, settings] = await Promise.all([
        getUser(),
        getSettingsInfo(),
      ]);
      return {
        user: {
          ...user,
          preferred_llm_id: settings.user.preferred_llm_id,
          referrals_count: settings.user.referrals_count,
          active_discount:
            settings.user.active_discount ?? user.active_discount ?? null,
        },
        llms: settings.llms,
      };
    },
  );

export interface DailyBonusResponse {
  balance?: number;
  reward?: number;
}

export const claimDailyBonusApi = async (): Promise<DailyBonusResponse> => {
  const response = await apiClient.post<DailyBonusResponse | "">(
    "/users/daily-bonus/claim/",
  );
  return response.data && typeof response.data === "object"
    ? response.data
    : {};
};

export const updatePreferredLLm = async (llmId: number): Promise<void> => {
  await apiClient.post("/users/settings/update-llm/", { llm_id: llmId });
};

export const redeemPromocode = async (
  code: string,
): Promise<RedeemPromocodeResponse> => {
  const response = await apiClient.post<RedeemPromocodeResponse>(
    "/users/promocodes/redeem/",
    { code },
  );
  return response.data;
};

export const updateProfile = async (
  username: string,
): Promise<{ username?: string }> => {
  const response = await apiClient.post("/users/settings/update-profile/", {
    username,
  });
  return response.data ?? {};
};

export const getAuthorProfile = async (
  userId: number,
): Promise<AuthorProfileResponse> => {
  const response = await apiClient.get<AuthorProfileResponse>(
    `/users/${userId}/profile/`,
  );
  return response.data;
};
