<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useChatsStore } from "@/store/chats";
import { useRouter } from "vue-router";
import type { Chat } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import { formatRelativeTime } from "@/utils/format";

const props = defineProps<{
  searchQuery?: string;
}>();

const store = useChatsStore();
const router = useRouter();
const parentRef = ref<HTMLElement | null>(null);
const confirmingDeleteId = ref<string | null>(null);

const filteredChats = computed(() => {
  const q = (props.searchQuery || "").trim().toLowerCase();
  if (!q) return store.chatsList;
  return store.chatsList.filter(
    (c) =>
      c.character.name.toLowerCase().includes(q) ||
      (c.last_message?.content || "").toLowerCase().includes(q),
  );
});

onMounted(() => {
  if (!store.isChatsLoaded) {
    store.fetchChatsList(false);
  }
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: filteredChats.value.length,
    getScrollElement: () => parentRef.value,
    estimateSize: () => 86,
    overscan: 5,
    getItemKey: (index) => filteredChats.value[index]?.id ?? index,
  })),
);

const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems());
const totalSize = computed(() => rowVirtualizer.value.getTotalSize());

watch(
  () => rowVirtualizer.value.getVirtualItems(),
  (virtualItems) => {
    if (!virtualItems.length || props.searchQuery?.trim()) return;
    const last = virtualItems[virtualItems.length - 1];
    if (
      last &&
      last.index >= store.chatsList.length - 4 &&
      store.chatsNextCursor
    ) {
      store.fetchChatsList(true);
    }
  },
);

const openChat = (characterId: number) => {
  router.push({ name: "chat", params: { id: characterId } });
};

const handleDelete = (e: Event, chat: Chat) => {
  e.stopPropagation();
  if (confirmingDeleteId.value !== chat.id) {
    confirmingDeleteId.value = chat.id;
    setTimeout(() => {
      if (confirmingDeleteId.value === chat.id) confirmingDeleteId.value = null;
    }, 2600);
    return;
  }
  confirmingDeleteId.value = null;
  store.removeChatFromList(chat);
};
</script>

<template>
  <div ref="parentRef" class="virtual-scroll-container">
    <div
      v-if="store.isChatsLoaded && filteredChats.length === 0"
      class="status-message"
    >
      <template v-if="searchQuery?.trim()">
        По запросу «{{ searchQuery }}» диалоги не найдены
      </template>
      <template v-else>
        У вас пока нет активных диалогов.<br />
        Выберите персонажа на витрине, чтобы начать историю.
      </template>
    </div>

    <div v-else class="virtual-sizer" :style="{ height: `${totalSize}px` }">
      <div
        v-for="virtualRow in virtualRows"
        :key="virtualRow.key.toString()"
        class="virtual-row"
        :style="{
          height: `${virtualRow.size}px`,
          transform: `translate3d(0, ${virtualRow.start}px, 0)`,
        }"
      >
        <div
          v-if="filteredChats[virtualRow.index]"
          class="chat-item"
          @click="openChat(filteredChats[virtualRow.index]!.character.id)"
        >
          <img
            :src="
              filteredChats[virtualRow.index]!.character.photo ||
              '/default-avatar.png'
            "
            :alt="filteredChats[virtualRow.index]!.character.name"
            class="avatar"
            loading="lazy"
            decoding="async"
          />

          <div class="chat-info">
            <div class="chat-top-line">
              <span class="name">
                {{ filteredChats[virtualRow.index]!.character.name }}
              </span>
              <span class="time">
                {{
                  formatRelativeTime(
                    filteredChats[virtualRow.index]!.last_message?.created_at ||
                      filteredChats[virtualRow.index]!.created_at,
                  )
                }}
              </span>
            </div>
            <div class="last-message">
              {{
                filteredChats[virtualRow.index]!.last_message?.content ||
                "Начните диалог..."
              }}
            </div>
          </div>

          <button
            type="button"
            class="delete-chat-btn"
            :class="{
              confirming:
                confirmingDeleteId === filteredChats[virtualRow.index]!.id,
            }"
            :aria-label="
              confirmingDeleteId === filteredChats[virtualRow.index]!.id
                ? 'Подтвердить удаление'
                : 'Удалить диалог'
            "
            @click="handleDelete($event, filteredChats[virtualRow.index]!)"
          >
            <AppIcon
              :name="
                confirmingDeleteId === filteredChats[virtualRow.index]!.id
                  ? 'check'
                  : 'trash'
              "
              :size="15"
            />
          </button>
        </div>
      </div>
    </div>

    <div v-if="store.isChatsLoading" class="bottom-loader">
      <div class="spinner"></div>
    </div>
  </div>
</template>

<style scoped>
.virtual-scroll-container {
  height: 100%;
  width: 100%;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 6px 14px 16px;
  -webkit-overflow-scrolling: touch;
}

.virtual-sizer {
  position: relative;
  width: 100%;
}

.virtual-row {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding-bottom: 10px;
}

.chat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  cursor: pointer;
  height: 100%;
  box-sizing: border-box;
  transition:
    border-color 0.15s ease,
    transform 0.12s ease;
}

.chat-item:hover {
  border-color: var(--border-strong);
}

.chat-item:active {
  transform: scale(0.99);
}

.avatar {
  width: 50px;
  height: 50px;
  border-radius: var(--radius-md);
  object-fit: cover;
  flex-shrink: 0;
  background: var(--bg-elevated-2);
}

.chat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chat-top-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.name {
  font-weight: 800;
  font-size: 15px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.time {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 600;
  flex-shrink: 0;
}

.last-message {
  font-size: 13px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.delete-chat-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.delete-chat-btn:hover {
  background: var(--bg-surface-hover);
  color: var(--danger);
}

.delete-chat-btn.confirming {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(239, 68, 68, 0.4);
  color: var(--danger);
}

.status-message {
  color: var(--text-secondary);
  text-align: center;
  padding: 56px 20px;
  font-size: 14px;
  line-height: 1.55;
}

.bottom-loader {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2.5px solid var(--border-strong);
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
