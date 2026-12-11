import apiClient from "./apiClient";
import type { Character, ModerationStatus, PaginatedResponse } from "@/types";

interface FetchParams {
  tab?: "all" | "favorites" | "my";
  sort?: "recent" | "popular";
  cursor?: string;
}

export interface CreateCharacterPayload {
  name: string;
  tagline: string;
  system_prompt: string;
  greeting_message: string;
  avatar: string | null;
  is_public: boolean;
}

export interface CreateCharacterResponse {
  status: string;
  id: number;
  new_balance: number;
  is_public: boolean;
  moderation_status: ModerationStatus;
}

export const getCharacters = async (
  params: FetchParams,
): Promise<PaginatedResponse<Character>> => {
  const response = await apiClient.get<PaginatedResponse<Character>>(
    "/characters/",
    { params },
  );
  return response.data;
};

export const getCharacterById = async (id: number): Promise<Character> => {
  const response = await apiClient.get<Character>(`/characters/${id}/`);
  return response.data;
};

export const toggleFavoriteApi = async (
  characterId: number,
): Promise<{ status: string }> => {
  const response = await apiClient.post(
    `/characters/${characterId}/favorite/`,
    {},
  );
  return response.data;
};

export const createCharacterApi = async (
  data: CreateCharacterPayload,
): Promise<CreateCharacterResponse> => {
  const response = await apiClient.post<CreateCharacterResponse>(
    "/characters/create/",
    data,
  );
  return response.data;
};