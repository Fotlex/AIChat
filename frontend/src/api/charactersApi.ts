import apiClient from "./apiClient";
import type {
  Character,
  CharactersFeedResponse,
  GenderFilter,
  SortOption,
  TabFilter,
  ModerationStatus,
} from "@/types";

const USE_MOCK_FALLBACK = false;

export interface FetchCharactersParams {
  tab: TabFilter;
  gender: GenderFilter;
  sort: SortOption;
  cursor?: string | null;
  signal?: AbortSignal;
}

export interface CreateCharacterPayload {
  name: string;
  gender: "M" | "F";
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

  if (USE_MOCK_FALLBACK) {
    return getCharactersMock(params);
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

async function getCharactersMock(
  params: FetchCharactersParams,
): Promise<CharactersFeedResponse> {
  const sample: Character[] = [
    {
      id: 101,
      name: "Аврора",
      gender: "F",
      tagline: "Киберпанк-хакер из Нео-Токио",
      user_story: "Знает все секреты корпорации и ищет напарника на одну ночь.",
      photo: null,
      author_id: 0,
      author_name: "LunaAI",
      likes_count: 1420,
      is_favorite: false,
      greeting_message: "Подключайся к моей сети, пока нас не отследили.",
      chat_id: null,
      moderation_status: "approved",
    },
    {
      id: 102,
      name: "Данте",
      gender: "M",
      tagline: "Ночной детектив с секретом",
      user_story: "Расследует дела, за которые не берётся полиция.",
      photo: null,
      author_id: 0,
      author_name: "LunaAI",
      likes_count: 980,
      is_favorite: false,
      greeting_message: "Ты вовремя. У меня как раз остыл кофе.",
      chat_id: null,
      moderation_status: "approved",
    },
  ];
  const filtered =
    params.gender === "all"
      ? sample
      : sample.filter((c) => c.gender === params.gender);
  return {
    items: filtered,
    next_cursor: null,
    featured_list:
      params.tab === "all" && params.sort === "popular" && !params.cursor
        ? filtered.slice(0, 4)
        : [],
  };
}
