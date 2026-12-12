export type ModerationStatus = "private" | "pending" | "approved" | "rejected";
export type CharacterGender = "M" | "F";
export type GenderFilter = "all" | CharacterGender;
export type TabFilter = "all" | "favorites" | "my";
export type SortOption = "popular" | "recent";
export type MyStatusFilter = "all" | ModerationStatus;

export interface Character {
  id: number;
  name: string;
  gender: CharacterGender;
  tagline: string;
  user_story: string;
  photo: string | null;
  author_id: number | null;
  author_name: string | null;
  likes_count: number;
  is_favorite: boolean;
  greeting_message: string | null;
  chat_id: string | null;
  created_at?: string;
  is_public?: boolean;
  moderation_status?: ModerationStatus;
  moderation_comment?: string;
  system_prompt?: string;
}

export interface CharactersFeedResponse {
  items: Character[];
  next_cursor: string | null;
  featured_list?: Character[];
}

export interface ActiveDiscount {
  code: string;
  discount_percent: number;
}

export interface LlmModel {
  id: number;
  name: string;
  cost_per_request: number;
  description?: string;
}

export interface User {
  id: number;
  username: string | null;
  balance: number;
  preferred_llm_id?: number | null;
  referrals_count?: number;
  can_claim_daily_bonus?: boolean;
  active_discount?: ActiveDiscount | null;
}

export interface SettingsInfoResponse {
  user: {
    id?: number;
    username: string | null;
    preferred_llm_id: number | null;
    referrals_count: number;
    active_discount?: ActiveDiscount | null;
  };
  llms: LlmModel[];
  my_characters: Character[];
}

export interface BootstrapResponse {
  user: User;
  llms: LlmModel[];
}

export interface AuthorProfileResponse {
  user: {
    id: number;
    username: string | null;
  };
  characters: Character[];
}

export interface Tariff {
  id: number;
  name: string;
  cost: number;
  original_cost?: number;
  discount_percent?: number;
  reward: number;
  photo: string | null;
  currency?: "RUB" | "XTR";
}

export interface TariffsResponse {
  items: Tariff[];
  active_discount: ActiveDiscount | null;
}

export interface RedeemPromocodeResponse {
  message: string;
  reward: number;
  discount_percent: number;
  code: string;
  balance?: number;
}

export interface Message {
  id: number | string;
  client_key?: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  is_pending?: boolean;
  is_error?: boolean;
  is_streaming?: boolean;
  variants?: string[];
  variant?: number;
}

export interface Chat {
  id: string;
  character: Character;
  last_message: Message | null;
  created_at: string;
}

export interface ChatState {
  characterId: number;
  chatId: string | null;
  messages: Message[];
  nextCursor: string | null;
  isFullyLoaded: boolean;
}

export interface PaginatedResponse<T> {
  next_cursor: string | null;
  items: T[];
}

export type AppTheme = "ink" | "lagoon" | "rose" | "ember" | "paper";
export type ChatFont = "system" | "serif" | "mono";
export type ChatFontSize = "sm" | "md" | "lg";
export type ChatLayout = "novel" | "bubbles";
export type FxMode = "auto" | "full" | "lite";
