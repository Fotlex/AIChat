import { defineStore } from "pinia";
import { useAuthStore } from "./auth";
import { shallowRef, triggerRef, computed, ref } from "vue";
import type { Message, ChatState, Chat } from "@/types";
import { useCharactersStore } from "./characters";
import { useUserStore } from "./user";
import { useToast } from "@/composables/useToast";
import {
  deleteChatApi,
  deleteMessageApi,
  editMessageApi,
  getChatMessages,
  getChats,
  regenerateMessageRequest,
} from "@/api/chatsApi";

const MAX_CACHE_SIZE = 5;

export const useChatsStore = defineStore("chats", () => {
  const { showToast } = useToast();

  const chatsList = ref<Chat[]>([]);
  const chatsNextCursor = ref<string | null>(null);
  const isChatsLoading = ref(false);
  const isChatsLoaded = ref(false);

  const chatCache = shallowRef(new Map<number, ChatState>());
  const lruOrder: number[] = [];

  const activeCharacterId = shallowRef<number | null>(null);
  const isSending = shallowRef(false);
  const isLoadingHistory = shallowRef(false);
  const insufficientBalanceFlag = ref(false);

  let streamAbortController: AbortController | null = null;

  const activeChatState = computed(() => {
    if (activeCharacterId.value === null) return null;
    return chatCache.value.get(activeCharacterId.value) || null;
  });

  async function fetchChatsList(loadMore = false) {
    if (isChatsLoading.value) return;
    if (loadMore && !chatsNextCursor.value) return;

    isChatsLoading.value = true;
    try {
      const data = await getChats(loadMore ? chatsNextCursor.value : null);
      if (loadMore) {
        const existingIds = new Set(chatsList.value.map((c) => c.id));
        const fresh = data.items.filter((c) => !existingIds.has(c.id));
        chatsList.value.push(...fresh);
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

  function touchCache(charId: number) {
    const idx = lruOrder.indexOf(charId);
    if (idx !== -1) lruOrder.splice(idx, 1);
    lruOrder.push(charId);
    if (lruOrder.length > MAX_CACHE_SIZE) {
      const toRemove = lruOrder.shift();
      if (toRemove !== undefined && toRemove !== activeCharacterId.value) {
        chatCache.value.delete(toRemove);
        triggerRef(chatCache);
      }
    }
  }

  async function enterChat(characterId: number) {
    activeCharacterId.value = characterId;
    insufficientBalanceFlag.value = false;

    if (chatCache.value.has(characterId)) {
      touchCache(characterId);
      return;
    }

    const charStore = useCharactersStore();
    let character = charStore.getCachedCharacter(characterId) ?? undefined;
    let chatId = character?.chat_id || null;

    if (!chatId) {
      const existingChat = chatsList.value.find(
        (c) => c.character.id === characterId,
      );
      if (existingChat) {
        chatId = existingChat.id;
        if (!character) character = existingChat.character;
      }
    }

    const initialState: ChatState = {
      characterId,
      chatId,
      messages: [],
      nextCursor: null,
      isFullyLoaded: false,
    };

    if (!initialState.chatId && character?.greeting_message) {
      initialState.messages = [
        {
          id: `welcome_${characterId}`,
          role: "assistant",
          content: character.greeting_message,
          created_at: new Date().toISOString(),
        },
      ];
      initialState.isFullyLoaded = true;
    }

    chatCache.value.set(characterId, initialState);
    touchCache(characterId);
    triggerRef(chatCache);

    if (initialState.chatId) {
      await loadHistory(characterId);
    }
  }

  async function loadHistory(charId: number): Promise<boolean> {
    const state = chatCache.value.get(charId);
    if (
      !state ||
      !state.chatId ||
      state.isFullyLoaded ||
      isLoadingHistory.value
    ) {
      return false;
    }

    isLoadingHistory.value = true;
    try {
      const data = await getChatMessages(state.chatId, state.nextCursor);

      if (!data.items.length) {
        state.isFullyLoaded = true;
        return false;
      }

      const reversedItems = [...data.items].reverse();
      state.messages = reversedItems.concat(state.messages);
      state.nextCursor = data.next_cursor;
      if (!data.next_cursor) state.isFullyLoaded = true;

      triggerRef(chatCache);
      return true;
    } catch {
      return false;
    } finally {
      isLoadingHistory.value = false;
    }
  }

  function stopGeneration() {
    if (streamAbortController) {
      streamAbortController.abort();
      streamAbortController = null;
    }
    isSending.value = false;
    const state = activeChatState.value;
    if (state) {
      for (const m of state.messages) {
        if (m.is_streaming) m.is_streaming = false;
        if (m.is_pending) m.is_pending = false;
      }
      state.messages = [...state.messages];
      triggerRef(chatCache);
    }
  }

  async function readSseStream(
    response: Response,
    state: ChatState,
    userMsg: Message | null,
    existingAiMessage: Message | null,
  ) {
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let aiMessage: Message | null = existingAiMessage;

    if (!reader) return;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";

      for (const part of parts) {
        if (!part.startsWith("data: ")) continue;
        const dataStr = part.slice(6).trim();
        if (!dataStr) continue;

        try {
          const data = JSON.parse(dataStr);

          if (data.type === "init") {
            if (userMsg && data.user_msg?.id) {
              userMsg.id = data.user_msg.id;
            }
            if (data.chat_id) {
              state.chatId = data.chat_id;
            }
            if (!aiMessage) {
              aiMessage = {
                id: data.ai_msg_id || `ai_${Date.now()}`,
                role: "assistant",
                content: "",
                created_at: new Date().toISOString(),
                is_streaming: true,
              };
              state.messages = [...state.messages, aiMessage];
            }
          } else if (data.type === "chunk" && aiMessage) {
            aiMessage.content += data.text || "";
            state.messages = [...state.messages];
          } else if (data.type === "done") {
            if (aiMessage) {
              aiMessage.is_streaming = false;
              if (data.ai_msg_id) aiMessage.id = data.ai_msg_id;
              state.messages = [...state.messages];
            }
            updateChatListLocally(
              state.characterId,
              state.chatId as string,
              aiMessage?.content || "",
            );
            useUserStore().fetchUser(true);
          }
        } catch {
          // ignore malformed SSE fragment
        }
      }
      triggerRef(chatCache);
    }

    if (aiMessage) {
      aiMessage.is_streaming = false;
      state.messages = [...state.messages];
      triggerRef(chatCache);
    }
  }

  async function performSend(msg: Message, state: ChatState) {
    msg.is_pending = true;
    msg.is_error = false;
    isSending.value = true;
    insufficientBalanceFlag.value = false;
    streamAbortController = new AbortController();
    triggerRef(chatCache);

    try {
      const authStore = useAuthStore();
      const doFetch = (token: string | null) =>
        fetch(`/api/v1/chats/character/${state.characterId}/send/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token || ""}`,
          },
          body: JSON.stringify({ content: msg.content }),
          signal: streamAbortController?.signal,
        });

      let response = await doFetch(authStore.accessToken);
      if (response.status === 401) {
        const refreshed = await authStore.refreshAccessToken();
        if (refreshed) {
          response = await doFetch(refreshed);
        }
      }

      if (!response.ok) {
        if (response.status === 402) {
          insufficientBalanceFlag.value = true;
          showToast("Недостаточно кристаллов для отправки", "error");
        } else {
          showToast("Ошибка при отправке сообщения", "error");
        }
        throw new Error(`HTTP ${response.status}`);
      }

      msg.is_pending = false;
      await readSseStream(response, state, msg, null);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        msg.is_pending = false;
      } else {
        msg.is_error = true;
      }
    } finally {
      msg.is_pending = false;
      isSending.value = false;
      streamAbortController = null;
      triggerRef(chatCache);
    }
  }

  async function sendMessage(content: string) {
    const state = activeChatState.value;
    if (!state || !content.trim() || isSending.value) return;

    const userMsg: Message = {
      id: `temp_${Date.now()}`,
      role: "user",
      content: content.trim(),
      created_at: new Date().toISOString(),
      is_pending: true,
      is_error: false,
    };

    state.messages = [...state.messages, userMsg];
    await performSend(userMsg, state);
  }

  async function retryMessage(msg: Message) {
    const state = activeChatState.value;
    if (!state || isSending.value) return;
    await performSend(msg, state);
  }

  async function regenerateMessage(msg: Message) {
    const state = activeChatState.value;
    if (!state || !state.chatId || isSending.value) return;
    if (String(msg.id).startsWith("welcome_")) return;

    const prevContent = msg.content;
    msg.content = "";
    msg.is_streaming = true;
    msg.is_error = false;
    isSending.value = true;
    state.messages = [...state.messages];
    triggerRef(chatCache);

    streamAbortController = new AbortController();

    try {
      const authStore = useAuthStore();
      const response = await regenerateMessageRequest({
        chatId: state.chatId,
        messageId: msg.id,
        token: authStore.accessToken,
        refreshTokenFn: authStore.refreshAccessToken,
        signal: streamAbortController.signal,
      });

      if (!response.ok) {
        if (response.status === 402) {
          insufficientBalanceFlag.value = true;
          showToast("Недостаточно кристаллов для перегенерации", "error");
        }
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const json = await response.json();
        msg.content = json.content || prevContent;
        msg.is_streaming = false;
        state.messages = [...state.messages];
        updateChatListLocally(state.characterId, state.chatId, msg.content);
        useUserStore().fetchUser(true);
      } else {
        await readSseStream(response, state, null, msg);
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        msg.content = prevContent;
        msg.is_error = true;
        showToast("Не удалось перегенерировать ответ", "error");
      }
    } finally {
      msg.is_streaming = false;
      isSending.value = false;
      streamAbortController = null;
      state.messages = [...state.messages];
      triggerRef(chatCache);
    }
  }

  async function editMessage(messageId: number | string, newContent: string) {
    const state = activeChatState.value;
    if (!state) return;
    const trimmed = newContent.trim();
    if (!trimmed) return;

    const target = state.messages.find((m) => m.id === messageId);
    if (!target || target.content === trimmed) return;

    const prev = target.content;
    target.content = trimmed;
    state.messages = [...state.messages];
    triggerRef(chatCache);

    if (
      !state.chatId ||
      String(messageId).startsWith("welcome_") ||
      String(messageId).startsWith("temp_")
    ) {
      return;
    }

    try {
      await editMessageApi(state.chatId, messageId, trimmed);
      const last = state.messages[state.messages.length - 1];
      if (last && last.id === messageId) {
        updateChatListLocally(state.characterId, state.chatId, trimmed);
      }
      showToast("Сообщение изменено", "success");
    } catch {
      target.content = prev;
      state.messages = [...state.messages];
      triggerRef(chatCache);
      showToast("Не удалось сохранить изменение", "error");
    }
  }

  async function deleteMessage(messageId: number | string) {
    const state = activeChatState.value;
    if (!state) return;

    const idx = state.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;

    const removed = state.messages[idx]!;
    state.messages = state.messages.filter((m) => m.id !== messageId);
    triggerRef(chatCache);

    if (
      !state.chatId ||
      String(messageId).startsWith("welcome_") ||
      String(messageId).startsWith("temp_")
    ) {
      return;
    }

    try {
      await deleteMessageApi(state.chatId, messageId);
      const last = state.messages[state.messages.length - 1];
      updateChatListLocally(
        state.characterId,
        state.chatId,
        last?.content || "",
      );
      showToast("Сообщение удалено", "info");
    } catch {
      const restored = [...state.messages];
      restored.splice(idx, 0, removed);
      state.messages = restored;
      triggerRef(chatCache);
      showToast("Не удалось удалить сообщение", "error");
    }
  }

  async function removeChatFromList(chat: Chat) {
    const prev = [...chatsList.value];
    chatsList.value = chatsList.value.filter((c) => c.id !== chat.id);
    chatCache.value.delete(chat.character.id);
    triggerRef(chatCache);

    try {
      await deleteChatApi(chat.id);
      showToast("Диалог удалён", "info");
    } catch {
      chatsList.value = prev;
      showToast("Не удалось удалить диалог", "error");
    }
  }

  function updateChatListLocally(
    characterId: number,
    chatId: string,
    lastMessageContent: string,
  ) {
    const existingIdx = chatsList.value.findIndex(
      (c) => c.character.id === characterId,
    );

    if (existingIdx !== -1) {
      const chat = chatsList.value.splice(existingIdx, 1)[0]!;
      if (!chat.last_message) {
        chat.last_message = {
          content: "",
          id: 0,
          role: "assistant",
          created_at: new Date().toISOString(),
        };
      }
      chat.last_message.content = lastMessageContent;
      chat.last_message.created_at = new Date().toISOString();
      chat.created_at = new Date().toISOString();
      chatsList.value.unshift(chat);
    } else if (chatId) {
      const charStore = useCharactersStore();
      const character = charStore.getCachedCharacter(characterId);
      if (character) {
        character.chat_id = chatId;
        chatsList.value.unshift({
          id: chatId,
          character,
          last_message: {
            content: lastMessageContent,
            id: 0,
            role: "assistant",
            created_at: new Date().toISOString(),
          },
          created_at: new Date().toISOString(),
        });
      }
    }
  }

  return {
    chatsList,
    chatsNextCursor,
    isChatsLoading,
    isChatsLoaded,
    fetchChatsList,
    removeChatFromList,

    chatCache,
    activeCharacterId,
    activeChatState,
    isLoadingHistory,
    isSending,
    insufficientBalanceFlag,
    enterChat,
    sendMessage,
    stopGeneration,
    loadHistory,
    retryMessage,
    regenerateMessage,
    editMessage,
    deleteMessage,
  };
});
