<script setup lang="ts">
import { computed } from "vue";
import type { Message } from "@/types";
import { formatTime, parseMessageSegments } from "@/utils/format";
import AppIcon from "@/components/ui/AppIcon.vue";

const props = defineProps<{
  message: Message;
  content: string;
  streaming: boolean;
  author: string;
  highlight: boolean;
  /** last AI reply & chat idle → variants / regenerate row */
  tools: boolean;
  canRegenerate: boolean;
}>();

const emit = defineEmits<{
  (e: "open", m: Message): void;
  (e: "retry", m: Message): void;
  (e: "regenerate", m: Message): void;
  (e: "variant", m: Message, dir: -1 | 1): void;
}>();

const isUser = computed(() => props.message.role === "user");
const segments = computed(() =>
  parseMessageSegments(props.content, !props.streaming),
);
const variantCount = computed(() => props.message.variants?.length ?? 0);
const variantPos = computed(
  () => (props.message.variant ?? variantCount.value - 1) + 1,
);
</script>

<template>
  <div class="msg" :class="isUser ? 'from-user' : 'from-ai'">
    <div v-if="!isUser" class="who">{{ author }}</div>

    <div
      class="body"
      :class="{ 'is-error': message.is_error }"
      role="button"
      tabindex="0"
      @click="emit('open', message)"
      @keydown.enter="emit('open', message)"
    >
      <span v-if="streaming && !content" class="dots" aria-label="Печатает">
        <i></i><i></i><i></i>
      </span>
      <template v-else>
        <template v-for="(seg, i) in segments" :key="i">
          <em v-if="seg.type === 'action' && highlight" class="act">{{
            seg.text
          }}</em>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <template v-else-if="seg.type === 'action'"
            >*{{ seg.text }}*</template
          >
          <template v-else>{{ seg.text }}</template>
        </template>
        <span v-if="streaming" class="caret" aria-hidden="true"></span>
      </template>
    </div>

    <div class="meta">
      <span v-if="message.is_pending" class="pending">
        <AppIcon name="clock" :size="11" />
      </span>
      <button
        v-else-if="message.is_error && isUser"
        type="button"
        class="retry"
        @click="emit('retry', message)"
      >
        <AppIcon name="refresh" :size="12" :stroke="2.2" />
        Не отправлено · повторить
      </button>
      <span v-else-if="!streaming">{{ formatTime(message.created_at) }}</span>
    </div>

    <div v-if="tools" class="tools">
      <div v-if="variantCount > 1" class="variants">
        <button
          type="button"
          class="v-btn"
          :disabled="variantPos <= 1"
          aria-label="Предыдущий вариант"
          @click="emit('variant', message, -1)"
        >
          <AppIcon name="back" :size="15" />
        </button>
        <span class="v-count">{{ variantPos }} / {{ variantCount }}</span>
        <button
          type="button"
          class="v-btn"
          :disabled="variantPos >= variantCount"
          aria-label="Следующий вариант"
          @click="emit('variant', message, 1)"
        >
          <AppIcon name="chevron-right" :size="15" />
        </button>
      </div>
      <button
        v-if="canRegenerate"
        type="button"
        class="regen"
        @click="emit('regenerate', message)"
      >
        <AppIcon name="refresh" :size="14" />
        Другой ответ
      </button>
    </div>
  </div>
</template>

<style scoped>
.msg {
  display: flex;
  flex-direction: column;
  padding: 7px 0;
}

.from-user {
  align-items: flex-end;
}

.from-ai {
  align-items: flex-start;
}

.body {
  max-width: min(86%, 620px);
  font-family: var(--chat-font);
  font-size: var(--chat-size);
  line-height: var(--chat-line);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  cursor: pointer;
  -webkit-touch-callout: none;
}

.body.is-error {
  opacity: 0.55;
}

.from-user .body {
  padding: 10px 15px;
  border-radius: 20px 20px 6px 20px;
  background: var(--msg-user-bg);
  color: var(--msg-user-text);
}

.from-user .act {
  color: inherit;
  opacity: 0.72;
}

.act {
  color: var(--msg-action);
  font-style: italic;
}

.who {
  display: none;
}

.from-ai .body {
  padding: 10px 15px;
  border-radius: 20px 20px 20px 6px;
  background: var(--msg-ai-bg);
  color: var(--msg-ai-text);
  border: 1px solid var(--c-line);
}

[data-chat="novel"] .from-ai .who {
  display: block;
  margin: 0 0 4px 16px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--c-accent);
}

[data-chat="novel"] .from-ai .body {
  max-width: 100%;
  padding: 1px 0 1px 15px;
  border: 0;
  border-left: 2px solid var(--c-accent-line);
  border-radius: 0;
  background: none;
}

[data-chat="novel"] .from-ai .meta {
  padding-left: 16px;
}

.meta {
  min-height: 16px;
  margin-top: 4px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--c-text-3);
}

.pending {
  display: inline-flex;
}

.retry {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--c-danger);
  font-size: 11.5px;
  font-weight: 700;
}

.tools {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
}

[data-chat="novel"] .from-ai .tools {
  padding-left: 14px;
}

.variants {
  display: inline-flex;
  align-items: center;
  height: 32px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
}

.v-btn {
  width: 32px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--c-text-2);
}

.v-btn:disabled {
  opacity: 0.3;
  pointer-events: none;
}

.v-count {
  min-width: 40px;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.regen {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  color: var(--c-text-2);
  font-size: 12.5px;
  font-weight: 700;
  transition: transform var(--t-fast) var(--ease-out);
}

.regen:active {
  transform: scale(0.95);
}

.caret {
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-left: 2px;
  vertical-align: text-bottom;
  background: var(--c-accent);
  animation: caret 0.9s steps(2) infinite;
}

.dots {
  display: inline-flex;
  gap: 4px;
  padding: 6px 0;
}

.dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--c-text-3);
  animation: dot 1s infinite ease-in-out;
}
.dots i:nth-child(2) {
  animation-delay: 0.15s;
}
.dots i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes caret {
  50% {
    opacity: 0;
  }
}

@keyframes dot {
  0%,
  80%,
  100% {
    opacity: 0.3;
    transform: scale(0.85);
  }
  40% {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
