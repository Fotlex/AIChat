<script setup lang="ts">
import { ref } from "vue";
import VirtualChatList from "@/components/VirtualChatList.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const search = ref("");
</script>

<template>
  <div class="chats-view">
    <div class="chats-search-wrap">
      <div class="chats-search-box">
        <AppIcon name="search" :size="16" class="search-ico" />
        <input
          v-model="search"
          type="text"
          placeholder="Поиск по вашим диалогам..."
        />
        <button
          v-if="search"
          type="button"
          class="clear-btn"
          aria-label="Очистить"
          @click="search = ''"
        >
          <AppIcon name="close" :size="14" />
        </button>
      </div>
    </div>

    <div class="chats-list-area">
      <VirtualChatList :search-query="search" />
    </div>
  </div>
</template>

<style scoped>
.chats-view {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chats-search-wrap {
  flex-shrink: 0;
  padding: 12px 14px 6px;
}

.chats-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

.search-ico {
  color: var(--text-muted);
}

.chats-search-box input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
}

.clear-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  padding: 4px;
}

.chats-list-area {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
</style>
