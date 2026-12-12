import { defineStore } from "pinia";
import { shallowRef, triggerRef } from "vue";
import type { Chat, ChatState, Message } from "@/types";
import { useCharactersStore } from "./characters";
import { useUserStore } from "./user";
import { useToast } from "@/composables/useToast";
import { useTelegram } from "@/composables/useTelegram";
import {
  deleteChatApi,
  deleteMessageApi,
  editMessageApi,
  getChatMessages,
  getChats,
  readSse,
  regenerateMessageStream,
  sendMessageStream,
  type SseEvent,
} from "@/api/chatsApi";

const MAX_CACHE_SIZE = 5;
const VARIANT_SAVE_DELAY_MS = 700;

let seq = 0;
const localKey = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

export const keyOf = (m: Message): string => m.client_key ?? String(m.id);

export const isLocalMessage = (m: Message): boolean =>
  typeof m.id === "string" && /^(tmp_|ai_|welcome_)/.test(m.id);

const nowIso = () => new Date().toISOString();

type MessageId = Message["id"];
const asId = (v: unknown): MessageId | null =>
  typeof v === "number" || typeof v === "string" ? v : null;

class HttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

interface StreamOptions {
  open: (signal: AbortSignal) => Promise<Response>;
  userKey?: string;
  regenKey?: string;
}

export const useChatsStore = defineStore("chats", () => {
  const { showToast } = useToast();
  const { haptic } = useTelegram();

  const chatsList = shallowRef<Chat[]>([]);
  const chatsNextCursor = shallowRef<string | null>(null);
  const isChatsLoading = shallowRef(false);
  const isChatsLoaded = shallowRef(false);

  const chatCache = shallowRef(new Map<number, ChatState>());
  const lru: number[] = [];
  const drafts = new Map<number, string>();

  const activeCharacterId = shallowRef<number | null>(null);
  const isLoadingHistory = shallowRef(false);
  const isSending = shallowRef(false);
  const lowBalance = shallowRef(false);

  const streamingKey = shallowRef<string | null>(null);
  const streamingCharacterId = shallowRef<number | null>(null);
  const streamText = shallowRef("");
  let pendingText = "";
  let flushRaf = 0;
  let abortCtrl: AbortController | null = null;
  const variantTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function beginStream(key: string) {
    streamingKey.value = key;
    streamText.value = "";
    pendingText = "";
  }

  function flushStream() {
    flushRaf = 0;
    if (pendingText) {
      streamText.value += pendingText;
      pendingText = "";
    }
  }

  function pushChunk(text: string) {
    if (!text) return;
    pendingText += text;
    if (!flushRaf) flushRaf = requestAnimationFrame(flushStream);
  }

  function endStream(): string {
    if (flushRaf) {
      cancelAnimationFrame(flushRaf);
      flushRaf = 0;
    }
    const full = streamText.value + pendingText;
    pendingText = "";
    streamText.value = "";
    streamingKey.value = null;
    return full;
  }

  const getState = (characterId: number) => chatCache.value.get(characterId);

  function commit(state: ChatState, messages: Message[]) {
    state.messages = messages;
    triggerRef(chatCache);
  }

  function indexOfKey(state: ChatState, key: string): number {
    const list = state.messages;
    for (let i = list.length - 1; i >= 0; i--) {
      if (keyOf(list[i]!) === key) return i;
    }
    return -1;
  }

  function findByKey(state: ChatState, key: string): Message | null {
    const i = indexOfKey(state, key);
    return i === -1 ? null : state.messages[i]!;
  }

  function patchMessage(
    state: ChatState,
    key: string,
    patch: Partial<Message>,
  ) {
    const i = indexOfKey(state, key);
    if (i === -1) return;
    const next = state.messages.slice();
    next[i] = { ...next[i]!, ...patch };
    commit(state, next);
  }

  function touchLru(characterId: number) {
    const i = lru.indexOf(characterId);
    if (i !== -1) lru.splice(i, 1);
    lru.push(characterId);
    while (lru.length > MAX_CACHE_SIZE) {
      const victim = lru.find(
        (id) =>
          id !== activeCharacterId.value && id !== streamingCharacterId.value,
      );
      if (victim === undefined) break;
      lru.splice(lru.indexOf(victim), 1);
      chatCache.value.delete(victim);
    }
  }

  async function fetchChatsList(loadMore = false) {
    if (isChatsLoading.value) return;
    if (loadMore && !chatsNextCursor.value) return;

    isChatsLoading.value = true;
    try {
      const data = await getChats(loadMore ? chatsNextCursor.value : null);
      if (loadMore) {
        const known = new Set(chatsList.value.map((c) => c.id));
        chatsList.value = chatsList.value.concat(
          data.items.filter((c) => !known.has(c.id)),
        );
      } else {
        chatsList.value = data.items;
      }
      chatsNextCursor.value = data.next_cursor;
      isChatsLoaded.value = true;
    } catch {
      showToast("Не удалось загрузить диалоги", "error");
    } finally {
      isChatsLoading.value = false;
    }
  }

  function touchChatList(
    characterId: number,
    chatId: string,
    preview: string,
    role: Message["role"] = "assistant",
  ) {
    const list = chatsList.value;
    const now = nowIso();
    const idx = list.findIndex((c) => c.character.id === characterId);
    let chat: Chat | null = null;

    if (idx !== -1) {
      const prev = list[idx]!;
      chat = {
        ...prev,
        last_message: {
          id: prev.last_message?.id ?? 0,
          role,
          content: preview,
          created_at: now,
        },
      };
    } else {
      const charStore = useCharactersStore();
      const character = charStore.getCachedCharacter(characterId);
      if (character) {
        if (character.chat_id !== chatId) {
          charStore.cacheCharacter({ ...character, chat_id: chatId });
        }
        chat = {
          id: chatId,
          character: { ...character, chat_id: chatId },
          last_message: { id: 0, role, content: preview, created_at: now },
          created_at: now,
        };
      }
    }

    if (!chat) return;
    const rest = idx === -1 ? list : list.filter((_, i) => i !== idx);
    chatsList.value = [chat, ...rest];
  }

  async function removeChat(chat: Chat) {
    const prev = chatsList.value;
    chatsList.value = prev.filter((c) => c.id !== chat.id);
    chatCache.value.delete(chat.character.id);
    triggerRef(chatCache);

    const charStore = useCharactersStore();
    const cached = charStore.getCachedCharacter(chat.character.id);
    if (cached?.chat_id) charStore.cacheCharacter({ ...cached, chat_id: null });

    try {
      await deleteChatApi(chat.id);
      haptic("light");
      showToast("Диалог удалён", "info");
    } catch {
      chatsList.value = prev;
      showToast("Не удалось удалить диалог", "error");
    }
  }

  async function enterChat(characterId: number) {
    activeCharacterId.value = characterId;
    lowBalance.value = false;

    if (chatCache.value.has(characterId)) {
      touchLru(characterId);
      return;
    }

    const character = useCharactersStore().getCachedCharacter(characterId);
    const chatId =
      character?.chat_id ??
      chatsList.value.find((c) => c.character.id === characterId)?.id ??
      null;

    const state: ChatState = {
      characterId,
      chatId,
      messages: [],
      nextCursor: null,
      isFullyLoaded: !chatId,
    };

    if (!chatId && character?.greeting_message) {
      state.messages = [
        {
          id: `welcome_${characterId}`,
          role: "assistant",
          content: character.greeting_message,
          created_at: nowIso(),
        },
      ];
    }

    chatCache.value.set(characterId, state);
    touchLru(characterId);
    triggerRef(chatCache);

    if (chatId) await loadHistory(characterId);
  }

  async function loadHistory(characterId: number): Promise<boolean> {
    const state = getState(characterId);
    if (!state?.chatId || state.isFullyLoaded || isLoadingHistory.value) {
      return false;
    }

    isLoadingHistory.value = true;
    try {
      const data = await getChatMessages(state.chatId, state.nextCursor);
      const older = data.items.slice().reverse();
      state.nextCursor = data.next_cursor;
      if (!data.next_cursor) state.isFullyLoaded = true;
      commit(state, older.concat(state.messages));
      return older.length > 0;
    } catch {
      showToast("Не удалось загрузить историю", "error");
      return false;
    } finally {
      isLoadingHistory.value = false;
    }
  }

  function modelCost(): number {
    return useUserStore().activeLlm?.cost_per_request ?? 0;
  }

  /** Client-side pre-check: no 402 round-trip when balance is clearly short. */
  function hasBalanceFor(): boolean {
    const user = useUserStore().currentUser;
    const cost = modelCost();
    if (user && cost > 0 && user.balance < cost) {
      lowBalance.value = true;
      haptic("warning");
      return false;
    }
    return true;
  }

  function dismissLowBalance() {
    lowBalance.value = false;
  }

  async function streamReply(state: ChatState, opts: StreamOptions) {
    const cost = modelCost();
    const ctrl = new AbortController();
    abortCtrl = ctrl;
    isSending.value = true;
    lowBalance.value = false;
    streamingCharacterId.value = state.characterId;

    const regenSource = opts.regenKey ? findByKey(state, opts.regenKey) : null;
    const regenVariants = regenSource
      ? (regenSource.variants ?? [regenSource.content])
      : null;

    let aiKey: string | null = opts.regenKey ?? null;
    let aiServerId: MessageId | null = null;
    let finished = false;
    let failed = false;
    let serverBalance: number | null = null;

    if (aiKey) {
      patchMessage(state, aiKey, { is_streaming: true, is_error: false });
      beginStream(aiKey);
    }

    const ensureAi = (serverId: MessageId | null = null) => {
      if (aiKey) return;
      const key = localKey("ai_");
      aiKey = key;
      commit(state, [
        ...state.messages,
        {
          id: serverId ?? key,
          client_key: key,
          role: "assistant",
          content: "",
          created_at: nowIso(),
          is_streaming: true,
        },
      ]);
      beginStream(key);
    };

    const onEvent = (ev: SseEvent) => {
      switch (ev.type) {
        case "init": {
          if (typeof ev.chat_id === "string") state.chatId = ev.chat_id;
          const userMsgId = asId(
            (ev.user_msg as { id?: unknown } | undefined)?.id,
          );
          if (opts.userKey && userMsgId !== null) {
            patchMessage(state, opts.userKey, { id: userMsgId });
          }
          ensureAi(asId(ev.ai_msg_id));
          break;
        }
        case "chunk":
          ensureAi();
          pushChunk(typeof ev.text === "string" ? ev.text : "");
          break;
        case "done":
          aiServerId = asId(ev.ai_msg_id);
          if (typeof ev.balance === "number") serverBalance = ev.balance;
          finished = true;
          break;
        case "error":
          throw new Error(
            typeof ev.message === "string" ? ev.message : "stream",
          );
      }
    };

    try {
      const res = await opts.open(ctrl.signal);
      if (!res.ok) throw new HttpError(res.status);
      if (opts.userKey)
        patchMessage(state, opts.userKey, { is_pending: false });

      if (
        (res.headers.get("content-type") || "").includes("application/json")
      ) {
        const json = (await res.json()) as SseEvent;
        if (typeof json.chat_id === "string") state.chatId = json.chat_id;
        ensureAi(asId(json.ai_msg_id));
        pushChunk(typeof json.content === "string" ? json.content : "");
        if (typeof json.balance === "number") serverBalance = json.balance;
        finished = true;
      } else {
        await readSse(res, onEvent);
      }
    } catch (err) {
      const aborted = (err as { name?: string })?.name === "AbortError";
      if (!aborted) {
        failed = true;
        haptic("error");
        if (err instanceof HttpError && err.status === 402) {
          lowBalance.value = true;
          showToast("Недостаточно кристаллов", "error");
        } else {
          showToast(
            opts.regenKey
              ? "Не удалось получить новый вариант"
              : "Не удалось получить ответ",
            "error",
          );
        }
      }
    } finally {
      const text = endStream();
      if (abortCtrl === ctrl) abortCtrl = null;
      isSending.value = false;
      streamingCharacterId.value = null;

      if (opts.userKey) {
        patchMessage(state, opts.userKey, {
          is_pending: false,
          is_error: failed && !text,
        });
      }

      if (aiKey) {
        const idPatch = aiServerId !== null ? { id: aiServerId } : {};
        if (regenVariants && regenSource) {
          if (text) {
            const variants = [...regenVariants, text];
            patchMessage(state, aiKey, {
              ...idPatch,
              content: text,
              variants,
              variant: variants.length - 1,
              is_streaming: false,
            });
          } else {
            patchMessage(state, aiKey, {
              content: regenSource.content,
              is_streaming: false,
            });
          }
        } else if (text) {
          patchMessage(state, aiKey, {
            ...idPatch,
            content: text,
            is_streaming: false,
          });
        } else {
          const dropKey = aiKey;
          commit(
            state,
            state.messages.filter((m) => keyOf(m) !== dropKey),
          );
        }
      }

      if (text && state.chatId) {
        touchChatList(state.characterId, state.chatId, text);
      }

      const userStore = useUserStore();
      const user = userStore.currentUser;
      if (user) {
        if (serverBalance !== null) user.balance = serverBalance;
        else if (finished && cost > 0)
          user.balance = Math.max(0, user.balance - cost);
        else if (text && !finished) void userStore.fetchUser(true);
      }
    }
  }

  async function sendMessage(
    characterId: number,
    content: string,
  ): Promise<boolean> {
    const state = getState(characterId);
    const text = content.trim();
    if (!state || !text) return false;
    if (isSending.value) {
      showToast("Дождитесь окончания ответа", "info");
      return false;
    }
    if (!hasBalanceFor()) return false;

    const key = localKey("tmp_");
    commit(state, [
      ...state.messages,
      {
        id: key,
        client_key: key,
        role: "user",
        content: text,
        created_at: nowIso(),
        is_pending: true,
      },
    ]);
    haptic("light");

    void streamReply(state, {
      userKey: key,
      open: (signal) => sendMessageStream(characterId, text, signal),
    });
    return true;
  }

  function retryMessage(characterId: number, key: string) {
    const state = getState(characterId);
    const msg = state ? findByKey(state, key) : null;
    if (!state || !msg || msg.role !== "user" || isSending.value) return;
    if (!hasBalanceFor()) return;

    patchMessage(state, key, { is_pending: true, is_error: false });
    void streamReply(state, {
      userKey: key,
      open: (signal) => sendMessageStream(characterId, msg.content, signal),
    });
  }

  function regenerate(characterId: number, key: string) {
    const state = getState(characterId);
    const msg = state ? findByKey(state, key) : null;
    if (!state?.chatId || !msg || isSending.value) return;
    if (isLocalMessage(msg)) {
      showToast("Ответ ещё сохраняется, попробуйте через секунду", "info");
      return;
    }
    if (!hasBalanceFor()) return;

    const chatId = state.chatId;
    const id = msg.id;
    haptic("medium");
    void streamReply(state, {
      regenKey: key,
      open: (signal) => regenerateMessageStream(chatId, id, signal),
    });
  }

  function selectVariant(characterId: number, key: string, dir: -1 | 1) {
    const state = getState(characterId);
    const msg = state ? findByKey(state, key) : null;
    if (!state || !msg?.variants || isSending.value) return;

    const current = msg.variant ?? msg.variants.length - 1;
    const next = current + dir;
    if (next < 0 || next >= msg.variants.length) return;

    patchMessage(state, key, { variant: next, content: msg.variants[next]! });
    haptic("select");

    const prev = variantTimers.get(key);
    if (prev) clearTimeout(prev);
    if (!state.chatId || isLocalMessage(msg)) return;

    const chatId = state.chatId;
    const id = msg.id;
    variantTimers.set(
      key,
      setTimeout(() => {
        variantTimers.delete(key);
        const fresh = getState(characterId);
        const cur = fresh ? findByKey(fresh, key) : null;
        if (!cur) return;
        editMessageApi(chatId, id, cur.content).catch(() => {
          showToast("Не удалось сохранить выбранный вариант", "error");
        });
        const last = fresh!.messages[fresh!.messages.length - 1];
        if (last && keyOf(last) === key)
          touchChatList(characterId, chatId, cur.content);
      }, VARIANT_SAVE_DELAY_MS),
    );
  }

  async function editMessage(
    characterId: number,
    key: string,
    content: string,
  ) {
    const state = getState(characterId);
    const msg = state ? findByKey(state, key) : null;
    const text = content.trim();
    if (!state || !msg || !text || msg.content === text) return;

    const prev = msg;
    patchMessage(state, key, {
      content: text,
      variants: undefined,
      variant: undefined,
    });

    if (!state.chatId || isLocalMessage(msg)) return;

    try {
      await editMessageApi(state.chatId, msg.id, text);
      const last = state.messages[state.messages.length - 1];
      if (last && keyOf(last) === key) {
        touchChatList(characterId, state.chatId, text, last.role);
      }
      showToast("Сообщение изменено", "success");
    } catch {
      patchMessage(state, key, {
        content: prev.content,
        variants: prev.variants,
        variant: prev.variant,
      });
      showToast("Не удалось сохранить изменение", "error");
    }
  }

  async function deleteMessage(characterId: number, key: string) {
    const state = getState(characterId);
    if (!state) return;
    const idx = indexOfKey(state, key);
    if (idx === -1) return;

    const removed = state.messages[idx]!;
    commit(
      state,
      state.messages.filter((_, i) => i !== idx),
    );
    haptic("light");

    if (!state.chatId || isLocalMessage(removed)) return;

    try {
      await deleteMessageApi(state.chatId, removed.id);
      const last = state.messages[state.messages.length - 1];
      touchChatList(characterId, state.chatId, last?.content ?? "", last?.role);
    } catch {
      const restored = state.messages.slice();
      restored.splice(Math.min(idx, restored.length), 0, removed);
      commit(state, restored);
      showToast("Не удалось удалить сообщение", "error");
    }
  }

  function stopGeneration() {
    abortCtrl?.abort();
  }

  function saveDraft(characterId: number, text: string) {
    if (text.trim()) drafts.set(characterId, text);
    else drafts.delete(characterId);
  }

  function getDraft(characterId: number): string {
    return drafts.get(characterId) ?? "";
  }

  return {
    chatsList,
    chatsNextCursor,
    isChatsLoading,
    isChatsLoaded,
    fetchChatsList,
    removeChat,

    chatCache,
    activeCharacterId,
    isLoadingHistory,
    isSending,
    lowBalance,
    streamingKey,
    streamingCharacterId,
    streamText,

    enterChat,
    loadHistory,
    sendMessage,
    retryMessage,
    regenerate,
    selectVariant,
    editMessage,
    deleteMessage,
    stopGeneration,
    dismissLowBalance,
    saveDraft,
    getDraft,
  };
});
