<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import type { Message } from "@/types";
import { parseMessageSegments } from "@/utils/format";
import AppIcon from "@/components/ui/AppIcon.vue";

const props = defineProps<{
  message: Message;
  isLastAssistant: boolean;
  isSending: boolean;
  highlightActions: boolean;
}>();

const emit = defineEmits<{
  (e: "retry", msg: Message): void;
  (e: "regenerate", msg: Message): void;
  (e: "edit", payload: { id: number | string; content: string }): void;
  (e: "delete", id: number | string): void;
  (e: "copy", content: string): void;
  (e: "resized"): void;
}>();

const showActions = ref(false);
const isEditing = ref(false);
const draftContent = ref("");
const editAreaRef = ref<HTMLTextAreaElement | null>(null);

const segments = computed(() => parseMessageSegments(props.message.content));

const isWelcome = computed(() =>
  String(props.message.id).startsWith("welcome_"),
);
const canRegenerate = computed(
  () =>
    props.isLastAssistant &&
    props.message.role === "assistant" &&
    !isWelcome.value &&
    !props.message.is_streaming &&
    !props.isSending,
);

const formatTime = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const toggleActions = () => {
  if (isEditing.value || props.message.is_streaming) return;
  showActions.value = !showActions.value;
  nextTick(() => emit("resized"));
};

const startEdit = () => {
  draftContent.value = props.message.content;
  isEditing.value = true;
  showActions.value = false;
  nextTick(() => {
    emit("resized");
    editAreaRef.value?.focus();
  });
};

const cancelEdit = () => {
  isEditing.value = false;
  nextTick(() => emit("resized"));
};

const saveEdit = () => {
  const trimmed = draftContent.value.trim();
  if (!trimmed) return;
  isEditing.value = false;
  emit("edit", { id: props.message.id, content: trimmed });
  nextTick(() => emit("resized"));
};
</script>

<template>
  <div
    class="message-row"
    :class="{
      'row-user': message.role === 'user',
      'row-assistant': message.role === 'assistant',
    }"
  >
    <div class="bubble-col">
      <div
        class="bubble"
        :class="{ editing: isEditing, interactive: !message.is_streaming }"
        @click="toggleActions"
      >
        <div v-if="isEditing" class="edit-box" @click.stop>
          <textarea
            ref="editAreaRef"
            v-model="draftContent"
            rows="3"
            class="edit-textarea"
            @keydown.meta.enter="saveEdit"
            @keydown.ctrl.enter="saveEdit"
          ></textarea>
          <div class="edit-controls">
            <button type="button" class="edit-btn cancel" @click="cancelEdit">
              Отмена
            </button>
            <button type="button" class="edit-btn save" @click="saveEdit">
              Сохранить
            </button>
          </div>
        </div>

        <template v-else>
          <div
            v-if="message.is_streaming && !message.content"
            class="typing-dots"
          >
            <span></span><span></span><span></span>
          </div>

          <div v-else class="bubble-text">
            <template v-for="(seg, idx) in segments" :key="idx">
              <em
                v-if="seg.type === 'action' && highlightActions"
                class="roleplay-action"
                >{{ seg.text }}</em
              >
              <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
              <span v-else>{{ seg.text }}</span>
            </template>
            <span v-if="message.is_streaming" class="stream-cursor"></span>
          </div>

          <div class="bubble-meta">
            <span>{{ formatTime(message.created_at) }}</span>
            <span v-if="message.is_pending" class="status-tag">
              <AppIcon name="clock" :size="10" />
            </span>
            <button
              v-else-if="message.is_error"
              type="button"
              class="retry-tag"
              @click.stop="emit('retry', message)"
            >
              Повторить
            </button>
          </div>
        </template>
      </div>

      <div
        v-if="
          !isEditing &&
          !message.is_streaming &&
          (showActions || isLastAssistant)
        "
        class="msg-actions"
        :class="{ compact: !showActions && isLastAssistant }"
      >
        <button
          v-if="canRegenerate"
          type="button"
          class="act-btn"
          title="Перегенерировать ответ"
          @click="emit('regenerate', message)"
        >
          <AppIcon name="refresh" :size="13" />
          <span>Ещё раз</span>
        </button>

        <button
          type="button"
          class="act-btn"
          title="Копировать"
          @click="emit('copy', message.content)"
        >
          <AppIcon name="copy" :size="13" />
        </button>

        <button
          type="button"
          class="act-btn"
          title="Редактировать"
          @click="startEdit"
        >
          <AppIcon name="edit" :size="13" />
        </button>

        <button
          type="button"
          class="act-btn danger"
          title="Удалить"
          @click="emit('delete', message.id)"
        >
          <AppIcon name="trash" :size="13" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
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

.bubble-col {
  max-width: 86%;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

@media (min-width: 720px) {
  .bubble-col {
    max-width: 72%;
  }
}

.row-user .bubble-col {
  align-items: flex-end;
}

.row-assistant .bubble-col {
  align-items: flex-start;
}

.bubble {
  padding: 10px 14px;
  border-radius: 18px;
  font-family: var(--chat-font-family);
  font-size: var(--chat-font-size);
  line-height: 1.48;
  word-wrap: break-word;
  white-space: pre-wrap;
  box-shadow: var(--shadow-card);
  min-width: 68px;
}

.bubble.interactive {
  cursor: pointer;
}

.bubble.editing {
  width: min(82vw, 440px);
  cursor: default;
}

.row-user .bubble {
  background: var(--chat-bubble-user);
  color: var(--chat-bubble-user-text);
  border-bottom-right-radius: 5px;
}

.row-assistant .bubble {
  background: var(--chat-bubble-ai);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-bottom-left-radius: 5px;
}

.roleplay-action {
  font-style: italic;
  color: var(--chat-action-color);
}

.row-user .roleplay-action {
  color: rgba(255, 255, 255, 0.88);
}

.stream-cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  background: var(--accent-primary);
  margin-left: 3px;
  vertical-align: text-bottom;
  animation: blink 0.8s steps(2) infinite;
}

.typing-dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 2px;
}

.typing-dots span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-muted);
  animation: pulseDot 1s ease-in-out infinite;
}
.typing-dots span:nth-child(2) {
  animation-delay: 0.16s;
}
.typing-dots span:nth-child(3) {
  animation-delay: 0.32s;
}

.bubble-meta {
  font-size: 10px;
  opacity: 0.65;
  margin-top: 4px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 5px;
}

.retry-tag {
  background: rgba(239, 68, 68, 0.18);
  color: var(--danger);
  border: none;
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}

.msg-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 2px;
}

.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition:
    color 0.14s ease,
    border-color 0.14s ease;
}

.act-btn:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
}

.act-btn.danger:hover {
  color: var(--danger);
  border-color: rgba(239, 68, 68, 0.45);
}

.edit-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.edit-textarea {
  width: 100%;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--bg-base);
  color: var(--text-primary);
  padding: 8px 10px;
  font-family: inherit;
  font-size: 15px;
  line-height: 1.4;
  resize: vertical;
  outline: none;
}

.edit-controls {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.edit-btn {
  padding: 6px 11px;
  border-radius: var(--radius-sm);
  border: none;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.edit-btn.cancel {
  background: var(--bg-surface);
  color: var(--text-secondary);
}

.edit-btn.save {
  background: var(--accent-gradient);
  color: var(--text-on-accent);
}

@keyframes pulseDot {
  0%,
  80%,
  100% {
    opacity: 0.35;
    transform: scale(0.85);
  }
  40% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
</style>
