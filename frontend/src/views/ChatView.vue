<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { Message } from "@/types";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useChatsStore } from "@/store/chats";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { getCharacterById } from "@/api/charactersApi";
import ChatHeader from "@/components/ChatHeader.vue";

const route = useRoute();
const router = useRouter();
const chatsStore = useChatsStore();
const userStore = useUserStore();
const charStore = useCharactersStore();

const characterId = Number(route.params.id);
const parentRef = ref<HTMLElement | null>(null);
const messageInput = ref("");
const textareaRef = ref<HTMLTextAreaElement | null>(null);

const character = computed(
  () => charStore.getCachedCharacter(characterId) || null,
);
const chatState = computed(() => chatsStore.activeChatState);

const messages = computed(() => {
  if (chatsStore.activeCharacterId === null) return [];
  return chatsStore.chatCache.get(chatsStore.activeCharacterId)?.messages ?? [];
});

const lastMsgLen = computed(() => {
  const arr = messages.value;
  return arr.length ? arr[arr.length - 1]!.content.length : 0;
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: messages.value.length,
    getScrollElement: () => parentRef.value,
    estimateSize: () => 70,
    overscan: 8,
    getItemKey: (index) => messages.value[index]?.id ?? index,
  })),
);

const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems());
const totalSize = computed(() => rowVirtualizer.value.getTotalSize());

let scrollRaf: number | null = null;
const scrollToBottom = (behavior: ScrollBehavior = "auto") => {
  if (scrollRaf !== null) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    if (!parentRef.value) return;
    parentRef.value.scrollTo({
      top: parentRef.value.scrollHeight,
      behavior,
    });
  });
};

onMounted(async () => {
  if (!charStore.getCachedCharacter(characterId)) {
    try {
      const fetched = await getCharacterById(characterId);
      charStore.cacheCharacter(fetched);
    } catch {
      router.back();
      return;
    }
  }
  await chatsStore.enterChat(characterId);
  nextTick(() => scrollToBottom("auto"));
});

watch(
  [() => messages.value.length, lastMsgLen],
  () => {
    if (chatsStore.isLoadingHistory || !parentRef.value) return;
    const el = parentRef.value;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (isNearBottom) {
      scrollToBottom(chatsStore.isSending ? "auto" : "smooth");
    }
  },
  { flush: "post" },
);

const handleScroll = (e: Event) => {
  const el = e.target as HTMLElement;
  if (
    el.scrollTop < 100 &&
    !chatsStore.isLoadingHistory &&
    chatState.value?.nextCursor
  ) {
    const oldHeight = el.scrollHeight;
    const oldTop = el.scrollTop;

    chatsStore.loadHistory(characterId).then((hasNew) => {
      if (hasNew) {
        nextTick(() => {
          el.scrollTop = oldTop + (el.scrollHeight - oldHeight);
        });
      }
    });
  }
};

const onInputResize = () => {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = "24px";
  el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
};

const sendMessage = async () => {
  if (!messageInput.value.trim() || chatsStore.isSending) return;
  const text = messageInput.value;
  messageInput.value = "";
  if (textareaRef.value) {
    textareaRef.value.style.height = "24px";
  }
  scrollToBottom("smooth");
  await chatsStore.sendMessage(text);
};

const retry = (msg: Message) => chatsStore.retryMessage(msg);

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
</script>

<template>
  <div class="chat-layout">
    <div class="cosmic-backdrop" aria-hidden="true"></div>

    <ChatHeader
      :character="character"
      :balance="userStore.balance"
      @back="router.back()"
    />

    <main ref="parentRef" class="messages-container" @scroll="handleScroll">
      <div class="virtual-sizer" :style="{ height: `${totalSize}px` }">
        <div
          v-for="virtualRow in virtualRows"
          :key="virtualRow.key.toString()"
          class="virtual-row-wrapper"
          :style="{ transform: `translateY(${virtualRow.start}px)` }"
          :data-index="virtualRow.index"
          :ref="(el) => rowVirtualizer.measureElement(el as HTMLElement)"
        >
          <div
            v-if="messages[virtualRow.index]"
            class="message-row"
            :class="{
              'row-user': messages[virtualRow.index]!.role === 'user',
              'row-assistant': messages[virtualRow.index]!.role === 'assistant',
            }"
          >
            <div class="bubble">
              <div class="bubble-text">
                {{ messages[virtualRow.index]!.content }}
              </div>
              <div class="bubble-meta">
                {{ formatTime(messages[virtualRow.index]!.created_at) }}
                <span
                  v-if="messages[virtualRow.index]!.is_pending"
                  class="status-icon pending"
                  >🕒</span
                >
                <span
                  v-else-if="messages[virtualRow.index]!.is_error"
                  class="status-icon error"
                  @click="retry(messages[virtualRow.index]!)"
                  >⚠️</span
                >
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="chatsStore.isLoadingHistory" class="history-loader">
        <div class="spinner-small"></div>
      </div>
    </main>

    <footer class="chat-footer">
      <div class="chat-footer-inner">
        <div class="input-wrapper">
          <textarea
            ref="textareaRef"
            v-model="messageInput"
            @input="onInputResize"
            placeholder="Написать сообщение..."
            class="message-input"
            rows="1"
            @keydown.enter.exact.prevent="sendMessage"
          ></textarea>
          <button
            @click="sendMessage"
            class="send-button"
            :disabled="!messageInput.trim() || chatsStore.isSending"
            aria-label="Отправить"
          >
            <i-local-send />
          </button>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.chat-layout {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  background: var(--bg-base);
  overflow: hidden;
}

.messages-container {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  padding: 0 12px;
  padding-top: calc(60px + env(safe-area-inset-top));
  contain: strict;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
}

.virtual-sizer {
  width: 100%;
  position: relative;
}

.virtual-row-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding: 4px 0;
  box-sizing: border-box;
}

.message-row {
  display: flex;
  width: 100%;
}
.row-user {
  justify-content: flex-end;
}
.row-assistant {
  justify-content: flex-start;
}

.bubble {
  max-width: 85%;
  padding: 10px 14px;
  border-radius: 18px;
  font-family: var(--chat-font-family);
  font-size: var(--chat-font-size);
  line-height: 1.45;
  word-wrap: break-word;
  white-space: pre-wrap;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
}

.row-user .bubble {
  background: var(--chat-bubble-user);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.row-assistant .bubble {
  background: var(--chat-bubble-ai);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-bottom-left-radius: 4px;
}

.bubble-meta {
  font-size: 10px;
  opacity: 0.65;
  text-align: right;
  margin-top: 4px;
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.chat-footer {
  position: relative;
  z-index: 10;
  flex-shrink: 0;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  background: var(--bg-chrome);
  border-top: 1px solid var(--border-subtle);
}

.chat-footer-inner {
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
}

.input-wrapper {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 22px;
  padding: 6px 8px 6px 14px;
}

.message-input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-primary);
  padding: 4px 0;
  outline: none;
  resize: none;
  height: 24px;
  line-height: 22px;
  font-family: inherit;
  font-size: 16px;
}

.send-button {
  flex-shrink: 0;
  background: var(--accent-gradient);
  border: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.send-button:disabled {
  opacity: 0.45;
}

.history-loader {
  position: absolute;
  top: 60px;
  left: 0;
  width: 100%;
  display: flex;
  justify-content: center;
  padding: 10px;
  pointer-events: none;
}

.spinner-small {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.status-icon {
  font-size: 10px;
}
.error {
  color: var(--danger);
  cursor: pointer;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
