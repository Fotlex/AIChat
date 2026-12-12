<script setup lang="ts">
import { computed, ref } from "vue";
import type { Chat } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import { formatRelativeTime, plainPreview } from "@/utils/format";

const props = defineProps<{
  chat: Chat;
  open: boolean;
}>();

const emit = defineEmits<{
  (e: "select", chat: Chat): void;
  (e: "delete", chat: Chat): void;
  (e: "swipe", open: boolean): void;
}>();

const REVEAL = 88;
const AXIS_LOCK = 8;

const dx = ref(0);
const dragging = ref(false);
let tracking = false;
let axis: "x" | "y" | null = null;
let startX = 0;
let startY = 0;
let base = 0;
let moved = false;

const offset = computed(() =>
  dragging.value ? dx.value : props.open ? -REVEAL : 0,
);

const preview = computed(() => plainPreview(props.chat.last_message?.content));
const time = computed(() =>
  formatRelativeTime(
    props.chat.last_message?.created_at || props.chat.created_at,
  ),
);

function onDown(e: PointerEvent) {
  if (e.pointerType === "mouse") return;
  tracking = true;
  axis = null;
  moved = false;
  startX = e.clientX;
  startY = e.clientY;
  base = props.open ? -REVEAL : 0;
}

function onMove(e: PointerEvent) {
  if (!tracking) return;
  const ddx = e.clientX - startX;
  const ddy = e.clientY - startY;
  if (!axis) {
    if (Math.abs(ddx) < AXIS_LOCK && Math.abs(ddy) < AXIS_LOCK) return;
    axis = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
    if (axis === "y") {
      tracking = false;
      return;
    }
    dragging.value = true;
    moved = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  dx.value = Math.min(0, Math.max(-REVEAL * 1.3, base + ddx));
}

function onUp() {
  tracking = false;
  if (!dragging.value) return;
  dragging.value = false;
  emit("swipe", dx.value < -REVEAL / 2);
}

function onClick() {
  if (moved) {
    moved = false;
    return;
  }
  if (props.open) {
    emit("swipe", false);
    return;
  }
  emit("select", props.chat);
}
</script>

<template>
  <div class="wrap">
    <button
      type="button"
      class="del"
      :tabindex="open ? 0 : -1"
      @click="emit('delete', chat)"
    >
      <AppIcon name="trash" :size="19" />
      <span>Удалить</span>
    </button>

    <div
      class="row"
      :class="{ dragging }"
      :style="{
        transform: offset ? `translate3d(${offset}px, 0, 0)` : undefined,
      }"
      role="button"
      tabindex="0"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @click="onClick"
      @keydown.enter="emit('select', chat)"
    >
      <img
        class="ava"
        :src="chat.character.photo || '/default-avatar.png'"
        :alt="chat.character.name"
        loading="lazy"
        decoding="async"
        draggable="false"
      />
      <div class="txt">
        <div class="line1">
          <span class="name display">{{ chat.character.name }}</span>
          <span class="time">{{ time }}</span>
        </div>
        <p class="last">
          <span v-if="chat.last_message?.role === 'user'" class="you">Вы:</span>
          {{ preview || "Начните диалог…" }}
        </p>
      </div>
      <button
        type="button"
        class="hover-del icon-btn sm"
        aria-label="Удалить диалог"
        @click.stop="emit('swipe', !open)"
      >
        <AppIcon name="trash" :size="15" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.wrap {
  position: relative;
  height: 68px;
  border-radius: var(--r-lg);
  overflow: hidden;
  background: var(--c-danger);
}

.del {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}

.row {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 12px 0 10px;
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  border-radius: var(--r-lg);
  cursor: pointer;
  touch-action: pan-y;
  transition: transform var(--t-slow) var(--ease-out);
  will-change: transform;
}

.row.dragging {
  transition: none;
}

.ava {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 16px;
  object-fit: cover;
  background: var(--c-s2);
}

.txt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.line1 {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.name {
  font-size: 17px;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.time {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--c-text-3);
}

.last {
  font-size: 13px;
  color: var(--c-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.you {
  color: var(--c-text-3);
  font-weight: 600;
}

.hover-del {
  display: none;
}

@media (hover: hover) {
  .hover-del {
    display: inline-flex;
    opacity: 0;
    transition: opacity var(--t-base);
  }
  .row:hover .hover-del {
    opacity: 1;
  }
  .hover-del:hover {
    color: var(--c-danger);
  }
}
</style>
