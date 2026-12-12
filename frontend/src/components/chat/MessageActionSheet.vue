<script setup lang="ts">
import { ref, watch } from "vue";
import type { Message } from "@/types";
import BaseSheet from "@/components/ui/BaseSheet.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { plainPreview } from "@/utils/format";

const props = defineProps<{
  message: Message | null;
  author: string;
  canEdit: boolean;
  canRegenerate: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "copy", m: Message): void;
  (e: "edit", m: Message): void;
  (e: "regenerate", m: Message): void;
  (e: "delete", m: Message): void;
}>();

const confirmDelete = ref(false);

watch(
  () => props.message,
  () => {
    confirmDelete.value = false;
  },
);

function onDelete() {
  if (!props.message) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  emit("delete", props.message);
}
</script>

<template>
  <BaseSheet
    :open="message !== null"
    :title="message?.role === 'user' ? 'Ваша реплика' : author"
    @close="emit('close')"
  >
    <template v-if="message">
      <p class="preview">{{ plainPreview(message.content) }}</p>

      <div class="actions">
        <button type="button" class="act" @click="emit('copy', message)">
          <AppIcon name="copy" :size="19" />
          Копировать
        </button>

        <button
          v-if="canRegenerate"
          type="button"
          class="act"
          @click="emit('regenerate', message)"
        >
          <AppIcon name="refresh" :size="19" />
          Другой ответ
        </button>

        <button
          v-if="canEdit"
          type="button"
          class="act"
          @click="emit('edit', message)"
        >
          <AppIcon name="edit" :size="19" />
          Изменить текст
        </button>

        <button
          v-if="canEdit"
          type="button"
          class="act danger"
          :class="{ confirm: confirmDelete }"
          @click="onDelete"
        >
          <AppIcon name="trash" :size="19" />
          {{ confirmDelete ? "Точно удалить? Нажмите ещё раз" : "Удалить" }}
        </button>
      </div>
    </template>
  </BaseSheet>
</template>

<style scoped>
.preview {
  padding: 12px 14px;
  margin-bottom: 12px;
  border-radius: var(--r-md);
  background: var(--c-s2);
  font-family: var(--chat-font);
  font-size: 14px;
  line-height: 1.5;
  color: var(--c-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 5;
  line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.actions {
  display: flex;
  flex-direction: column;
  border-radius: var(--r-md);
  background: var(--c-s2);
  overflow: hidden;
}

.act {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 52px;
  padding: 0 16px;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  color: var(--c-text);
  transition: background-color var(--t-fast);
}

.act + .act {
  border-top: 1px solid var(--c-line);
}

.act:active {
  background: var(--c-s3);
}

.act.danger {
  color: var(--c-danger);
}

.act.confirm {
  background: var(--c-danger-soft);
}
</style>
