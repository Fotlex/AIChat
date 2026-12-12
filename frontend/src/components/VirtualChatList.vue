<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useChatsStore } from "@/store/chats";
import { useRouter } from "vue-router";

const store = useChatsStore();
const router = useRouter();
const parentRef = ref<HTMLElement | null>(null);

onMounted(() => {
  if (!store.isChatsLoaded) {
    store.fetchChatsList(false);
  }
});

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: store.chatsList.length,
    getScrollElement: () => parentRef.value,
    estimateSize: () => 84,
    overscan: 5,
    getItemKey: (index) => store.chatsList[index]?.id ?? index,
  })),
);

const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems());
const totalSize = computed(() => rowVirtualizer.value.getTotalSize());

watch(
  () => rowVirtualizer.value.getVirtualItems(),
  (virtualItems) => {
    if (!virtualItems.length) return;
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
</script>

<template>
  <div ref="parentRef" class="virtual-scroll-container">
    <div
      v-if="store.isChatsLoaded && store.chatsList.length === 0"
      class="status-message"
    >
      У вас пока нет активных чатов.<br />Выберите персонажа на главной!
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
          v-if="store.chatsList[virtualRow.index]"
          class="chat-item"
          @click="openChat(store.chatsList[virtualRow.index]!.character.id)"
        >
          <img
            :src="
              store.chatsList[virtualRow.index]!.character.photo ||
              '/default-avatar.png'
            "
            :alt="store.chatsList[virtualRow.index]!.character.name"
            class="avatar"
            loading="lazy"
            decoding="async"
          />
          <div class="chat-info">
            <div class="name">
              {{ store.chatsList[virtualRow.index]!.character.name }}
            </div>
            <div class="last-message">
              {{
                store.chatsList[virtualRow.index]!.last_message?.content ||
                "Начните диалог..."
              }}
            </div>
          </div>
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
  padding: 14px;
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
  padding: 12px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  cursor: pointer;
  height: 100%;
  box-sizing: border-box;
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.chat-info {
  flex-grow: 1;
  overflow: hidden;
}

.name {
  font-weight: 700;
  font-size: 15px;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.last-message {
  font-size: 13px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-message {
  color: var(--text-secondary);
  text-align: center;
  padding-top: 56px;
  font-size: 14px;
  line-height: 1.5;
}

.bottom-loader {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2.5px solid rgba(255, 255, 255, 0.16);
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
