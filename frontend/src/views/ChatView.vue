<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useChatsStore } from "@/store/chats";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { usePreferencesStore } from "@/store/preferences";
import { useToast } from "@/composables/useToast";
import { getCharacterById } from "@/api/charactersApi";
import ChatHeader from "@/components/ChatHeader.vue";
import ChatMessageBubble from "@/components/ChatMessageBubble.vue";
import ModelPickerSheet from "@/components/ModelPickerSheet.vue";
import PhotoLightbox from "@/components/ui/PhotoLightbox.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const route = useRoute();
const router = useRouter();
const chatsStore = useChatsStore();
const userStore = useUserStore();
const charStore = useCharactersStore();
const prefs = usePreferencesStore();
const { showToast } = useToast();

const characterId = Number(route.params.id);
const parentRef = ref<HTMLElement | null>(null);
const messageInput = ref("");
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const isModelSheetOpen = ref(false);
const isPhotoOpen = ref(false);

const character = computed(
  () => charStore.getCachedCharacter(characterId) || null,
);
const chatState = computed(() => chatsStore.activeChatState);

const messages = computed(() => {
  if (chatsStore.activeCharacterId === null) return [];
  return chatsStore.chatCache.get(chatsStore.activeCharacterId)?.messages ?? [];
});

const lastAssistantIndex = computed(() => {
  for (let i = messages.value.length - 1; i >= 0; i--) {
    if (messages.value[i]?.role === "assistant") return i;
  }
  return -1;
});

const lastMsgLen = computed(() => {
  const arr = messages.value;
  return arr.length ? arr[arr.length - 1]!.content.length : 0;
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: messages.value.length,
    getScrollElement: () => parentRef.value,
    estimateSize: () => 76,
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
  if (!userStore.isSettingsLoaded) {
    userStore.loadSettingsInfo();
  }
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
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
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
  el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
};

const insertActionSyntax = () => {
  const el = textareaRef.value;
  if (!el) return;
  const start = el.selectionStart ?? messageInput.value.length;
  const end = el.selectionEnd ?? messageInput.value.length;
  const val = messageInput.value;

  if (start !== end) {
    const selected = val.slice(start, end);
    messageInput.value = `${val.slice(0, start)}*${selected}*${val.slice(end)}`;
    nextTick(() => {
      el.focus();
      el.setSelectionRange(end + 2, end + 2);
      onInputResize();
    });
  } else {
    messageInput.value = `${val.slice(0, start)}**${val.slice(end)}`;
    nextTick(() => {
      el.focus();
      el.setSelectionRange(start + 1, start + 1);
      onInputResize();
    });
  }
};

const sendMessage = async () => {
  if (chatsStore.isSending) {
    chatsStore.stopGeneration();
    return;
  }
  if (!messageInput.value.trim()) return;
  const text = messageInput.value;
  messageInput.value = "";
  if (textareaRef.value) {
    textareaRef.value.style.height = "24px";
  }
  scrollToBottom("smooth");
  await chatsStore.sendMessage(text);
};

const handleSelectModel = async (id: number) => {
  const ok = await userStore.selectLlm(id);
  if (ok) {
    const model = userStore.llms.find((m) => m.id === id);
    if (model) showToast(`Модель: ${model.name}`, "info");
    isModelSheetOpen.value = false;
  }
};

const handleCopy = async (content: string) => {
  try {
    await navigator.clipboard.writeText(content);
    showToast("Скопировано", "info");
  } catch {
    showToast("Не удалось скопировать", "error");
  }
};

const handleMeasure = () => {
  rowVirtualizer.value.measure();
};
</script>

<template>
  <div class="chat-layout">
    <ChatHeader
      :character="character"
      :balance="userStore.balance"
      :active-model="userStore.activeLlm"
      @back="router.back()"
      @open-photo="isPhotoOpen = true"
      @open-profile="
        router.push({ name: 'character-detail', params: { id: characterId } })
      "
      @open-models="isModelSheetOpen = true"
      @open-store="router.push('/store')"
    />

    <main ref="parentRef" class="messages-container" @scroll="handleScroll">
      <div v-if="chatsStore.isLoadingHistory" class="history-loader">
        <div class="spinner-small"></div>
      </div>

      <div class="virtual-sizer" :style="{ height: `${totalSize}px` }">
        <div
          v-for="virtualRow in virtualRows"
          :key="virtualRow.key.toString()"
          class="virtual-row-wrapper"
          :style="{ transform: `translateY(${virtualRow.start}px)` }"
          :data-index="virtualRow.index"
          :ref="(el) => rowVirtualizer.measureElement(el as HTMLElement)"
        >
          <ChatMessageBubble
            v-if="messages[virtualRow.index]"
            :message="messages[virtualRow.index]!"
            :is-last-assistant="virtualRow.index === lastAssistantIndex"
            :is-sending="chatsStore.isSending"
            :highlight-actions="prefs.highlightActions"
            @retry="chatsStore.retryMessage"
            @regenerate="chatsStore.regenerateMessage"
            @edit="(p) => chatsStore.editMessage(p.id, p.content)"
            @delete="chatsStore.deleteMessage"
            @copy="handleCopy"
            @resized="handleMeasure"
          />
        </div>
      </div>
    </main>

    <div v-if="chatsStore.insufficientBalanceFlag" class="low-balance-banner">
      <span>Недостаточно кристаллов для ответа</span>
      <button type="button" @click="router.push('/store')">Пополнить →</button>
    </div>

    <footer class="chat-footer">
      <div class="chat-footer-inner">
        <div class="input-wrapper">
          <button
            type="button"
            class="action-syntax-btn"
            title="Вставить действие *текст*"
            aria-label="Вставить действие в звёздочках"
            @click="insertActionSyntax"
          >
            *
          </button>

          <textarea
            ref="textareaRef"
            v-model="messageInput"
            placeholder="Написать сообщение..."
            class="message-input"
            rows="1"
            @input="onInputResize"
            @keydown.enter.exact.prevent="sendMessage"
          ></textarea>

          <button
            type="button"
            class="send-button"
            :class="{ stopping: chatsStore.isSending }"
            :disabled="!chatsStore.isSending && !messageInput.trim()"
            :aria-label="chatsStore.isSending ? 'Остановить' : 'Отправить'"
            @click="sendMessage"
          >
            <AppIcon
              :name="chatsStore.isSending ? 'stop' : 'arrow-up'"
              :size="17"
            />
          </button>
        </div>
      </div>
    </footer>

    <ModelPickerSheet
      :open="isModelSheetOpen"
      :models="userStore.llms"
      :selected-id="userStore.currentUser?.preferred_llm_id"
      @close="isModelSheetOpen = false"
      @select="handleSelectModel"
    />

    <PhotoLightbox
      v-if="character"
      :open="isPhotoOpen"
      :src="character.photo || '/default-avatar.png'"
      :alt="character.name"
      :caption="character.name"
      @close="isPhotoOpen = false"
    />
  </div>
</template>

<style scoped>
.chat-layout {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.messages-container {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  padding: 12px 12px 16px;
  contain: strict;
  width: 100%;
  max-width: 920px;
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
  padding: 5px 0;
  box-sizing: border-box;
}

.low-balance-banner {
  max-width: 920px;
  width: calc(100% - 24px);
  margin: 0 auto 8px;
  padding: 9px 14px;
  border-radius: var(--radius-md);
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: var(--danger);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
}

.low-balance-banner button {
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.chat-footer {
  flex-shrink: 0;
  padding: 8px 12px calc(10px + env(safe-area-inset-bottom));
  background: var(--bg-chrome);
  border-top: 1px solid var(--border-subtle);
}

.chat-footer-inner {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
}

.input-wrapper {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: 22px;
  padding: 6px 7px;
}

.action-syntax-btn {
  flex-shrink: 0;
  width: 30px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 17px;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.message-input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: none;
  color: var(--text-primary);
  padding: 5px 2px;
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
  color: var(--text-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.send-button.stopping {
  background: var(--bg-surface-hover);
  color: var(--text-primary);
  border: 1px solid var(--border-strong);
}

.send-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.history-loader {
  display: flex;
  justify-content: center;
  padding: 6px 0 12px;
}

.spinner-small {
  width: 18px;
  height: 18px;
  border: 2px solid var(--border-strong);
  border-top-color: var(--accent-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
