import apiClient from "./apiClient";
import { runWithStub } from "./stubs";
import type {
  Character,
  CharacterGender,
  CharactersFeedResponse,
  GenderFilter,
  ModerationStatus,
  SortOption,
  TabFilter,
} from "@/types";

export interface FetchCharactersParams {
  tab: TabFilter;
  gender: GenderFilter;
  sort: SortOption;
  cursor?: string | null;
  signal?: AbortSignal;
}

export interface CreateCharacterPayload {
  name: string;
  gender: CharacterGender;
  tagline: string;
  user_story: string;
  system_prompt: string;
  greeting_message: string;
  avatar: string | null;
  is_public: boolean;
}

export interface UpdateCharacterPayload {
  name: string;
  gender: CharacterGender;
  tagline: string;
  user_story: string;
  system_prompt: string;
  greeting_message: string;
  avatar?: string | null;
  is_public: boolean;
}

export interface CreateCharacterResponse {
  status: string;
  id: number;
  new_balance: number;
  is_public: boolean;
  moderation_status: ModerationStatus;
}

const TAB_CODE: Record<TabFilter, string> = {
  all: "all",
  favorites: "favorites",
  my: "my",
};

const SORT_CODE: Record<SortOption, string> = {
  popular: "popular",
  recent: "recent",
};

export const getCharacters = async (
  params: FetchCharactersParams,
): Promise<CharactersFeedResponse> => {
  const query: Record<string, string> = {
    tab: TAB_CODE[params.tab],
    sort: SORT_CODE[params.sort],
  };
  if (params.gender !== "all") {
    query.gender = params.gender;
  }
  if (params.cursor) {
    query.cursor = params.cursor;
  }

  const response = await apiClient.get<CharactersFeedResponse>("/characters/", {
    params: query,
    signal: params.signal,
  });

  const data = response.data;
  if (params.gender !== "all" && data.items.some((i) => i.gender)) {
    data.items = data.items.filter(
      (i) => !i.gender || i.gender === params.gender,
    );
  }
  return data;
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

// TODO(backend): implement PATCH /api/v1/characters/<id>/
export const updateCharacterApi = async (
  id: number,
  data: UpdateCharacterPayload,
): Promise<Partial<Character>> => {
  return runWithStub<Partial<Character>>(
    async () => {
      const response = await apiClient.patch<Character>(
        `/characters/${id}/`,
        data,
      );
      return response.data;
    },
    () => ({
      id,
      name: data.name,
      gender: data.gender,
      tagline: data.tagline,
      user_story: data.user_story,
      system_prompt: data.system_prompt,
      greeting_message: data.greeting_message,
      is_public: data.is_public,
      moderation_status: data.is_public ? "pending" : "private",
      ...(data.avatar ? { photo: data.avatar } : {}),
    }),
  );
};

// TODO(backend): implement DELETE /api/v1/characters/<id>/
export const deleteCharacterApi = async (id: number): Promise<void> => {
  return runWithStub<void>(
    async () => {
      await apiClient.delete(`/characters/${id}/`);
    },
    () => undefined,
  );
};
