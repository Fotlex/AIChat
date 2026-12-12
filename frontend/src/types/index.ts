export type ModerationStatus = "private" | "pending" | "approved" | "rejected";
export type CharacterGender = "M" | "F";
export type GenderFilter = "all" | CharacterGender;
export type TabFilter = "all" | "favorites" | "my";
export type SortOption = "popular" | "recent";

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

export interface User {
  id: number;
  username: string | null;
  balance: number;
  preferred_llm_id?: number | null;
  referrals_count?: number;
  can_claim_daily_bonus?: boolean;
  active_discount?: ActiveDiscount | null;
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
}

export interface Message {
  id: number | string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  is_pending?: boolean;
  is_error?: boolean;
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
