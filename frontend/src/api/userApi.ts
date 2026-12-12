import apiClient from "./apiClient";
import type {
  AuthorProfileResponse,
  RedeemPromocodeResponse,
  SettingsInfoResponse,
  User,
} from "@/types";

export const getUser = async (): Promise<User> => {
  const response = await apiClient.get<User>("/users/me/");
  return response.data;
};

export const claimDailyBonusApi = async (): Promise<number> => {
  const response = await apiClient.post("/users/daily-bonus/claim/");
  return response.status;
};

export const getSettingsInfo = async (): Promise<SettingsInfoResponse> => {
  const response = await apiClient.get<SettingsInfoResponse>(
    "/users/settings/info/",
  );
  return response.data;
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

export const updateProfile = async (username: string) => {
  const response = await apiClient.post("/users/settings/update-profile/", {
    username,
  });
  return response.data;
};

export const getAuthorProfile = async (
  userId: number,
): Promise<AuthorProfileResponse> => {
  const response = await apiClient.get<AuthorProfileResponse>(
    `/users/${userId}/profile/`,
  );
  return response.data;
};
