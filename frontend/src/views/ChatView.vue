<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { keyOf, useChatsStore } from "@/store/chats";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { usePreferencesStore } from "@/store/preferences";
import { useToast } from "@/composables/useToast";
import { useTelegram } from "@/composables/useTelegram";
import { getCharacterById } from "@/api/charactersApi";
import { goBack } from "@/router/navigation";
import type { ChatFontSize, ChatLayout, Message } from "@/types";
import ChatHeader from "@/components/chat/ChatHeader.vue";
import ChatMessage from "@/components/chat/ChatMessage.vue";
import ChatComposer from "@/components/chat/ChatComposer.vue";
import MessageActionSheet from "@/components/chat/MessageActionSheet.vue";
import ModelPickerSheet from "@/components/chat/ModelPickerSheet.vue";
import BaseSheet from "@/components/ui/BaseSheet.vue";
import PhotoLightbox from "@/components/ui/PhotoLightbox.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

const route = useRoute();
const router = useRouter();
const chats = useChatsStore();
const userStore = useUserStore();
const charStore = useCharactersStore();
const prefs = usePreferencesStore();
const { showToast } = useToast();
const { haptic } = useTelegram();

const characterId = Number(route.params.id);

const scrollRef = ref<HTMLElement | null>(null);
const composerRef = ref<InstanceType<typeof ChatComposer> | null>(null);

const draft = ref(chats.getDraft(characterId));
const editingKey = ref<string | null>(null);
let stashedDraft = "";

const sheetMsg = ref<Message | null>(null);
const isModelsOpen = ref(false);
const isStyleOpen = ref(false);
const isPhotoOpen = ref(false);
const showJump = ref(false);
const failed = ref(false);

const LAYOUTS: { key: ChatLayout; label: string; hint: string }[] = [
  { key: "novel", label: "Роман", hint: "Ответы как текст книги" },
  { key: "bubbles", label: "Пузыри", hint: "Классический мессенджер" },
];

const SIZES: { key: ChatFontSize; label: string }[] = [
  { key: "sm", label: "S" },
  { key: "md", label: "M" },
  { key: "lg", label: "L" },
];

const character = computed(() => charStore.getCachedCharacter(characterId));

type Row =
  | { kind: "intro"; key: string }
  | { kind: "msg"; key: string; m: Message };

const rows = computed<Row[]>(() => {
  const st = chats.chatCache.get(characterId);
  if (!st) return [];
  const out: Row[] = [];
  if (st.isFullyLoaded) out.push({ kind: "intro", key: "intro" });
  for (const m of st.messages) out.push({ kind: "msg", key: keyOf(m), m });
  return out;
});

const hasChat = computed(() =>
  Boolean(chats.chatCache.get(characterId)?.chatId),
);

/** Only the very last message, if it's a real AI reply, can be regenerated. */
const regenKey = computed(() => {
  const last = rows.value[rows.value.length - 1];
  if (last?.kind !== "msg" || last.m.role !== "assistant") return null;
  return String(last.m.id).startsWith("welcome_") ? null : last.key;
});

const busyHere = computed(
  () => chats.isSending && chats.streamingCharacterId === characterId,
);
const blocked = computed(() => chats.isSending && !busyHere.value);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: rows.value.length,
    getScrollElement: () => scrollRef.value,
    estimateSize: (i: number) => (rows.value[i]?.kind === "intro" ? 240 : 96),
    getItemKey: (i: number) => rows.value[i]?.key ?? i,
    overscan: 6,
    paddingStart: 8,
    paddingEnd: 16,
  })),
);

const rendered = computed(() =>
  virtualizer.value
    .getVirtualItems()
    .map((vr) => ({ vr, row: rows.value[vr.index] })),
);
const totalSize = computed(() => virtualizer.value.getTotalSize());

const measure = (el: unknown) => {
  if (el instanceof Element) virtualizer.value.measureElement(el);
};

let stick = true;
let bottomRaf = 0;

function toBottom(smooth = false) {
  if (bottomRaf) return;
  bottomRaf = requestAnimationFrame(() => {
    bottomRaf = 0;
    const el = scrollRef.value;
    if (!el) return;
    if (smooth) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else el.scrollTop = el.scrollHeight;
  });
}

function settle() {
  const n = rows.value.length;
  if (n) virtualizer.value.scrollToIndex(n - 1, { align: "end" });
  toBottom();
}

async function loadOlder() {
  const st = chats.chatCache.get(characterId);
  const el = scrollRef.value;
  if (!st?.nextCursor || chats.isLoadingHistory || !el) return;
  const prevHeight = el.scrollHeight;
  const ok = await chats.loadHistory(characterId);
  if (!ok) return;
  await nextTick();
  el.scrollTop += el.scrollHeight - prevHeight;
}

function onScroll() {
  const el = scrollRef.value;
  if (!el) return;
  const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
  stick = gap < 120;
  const jump = gap > 480;
  if (jump !== showJump.value) showJump.value = jump;
  if (el.scrollTop < 320) void loadOlder();
}

function jumpDown() {
  stick = true;
  toBottom(true);
}

watch(
  () => rows.value.length,
  (n, o) => {
    if (n <= o) return;
    const last = rows.value[n - 1];
    if (stick || (last?.kind === "msg" && last.m.role === "user")) {
      stick = true;
      toBottom(true);
    }
  },
  { flush: "post" },
);

watch(
  () => chats.streamText,
  () => {
    if (stick && busyHere.value) toBottom();
  },
  { flush: "post" },
);

onMounted(async () => {
  if (!userStore.llms.length) void userStore.loadSettingsInfo();

  if (!charStore.getCachedCharacter(characterId)) {
    try {
      charStore.cacheCharacter(await getCharacterById(characterId));
    } catch {
      failed.value = true;
      return;
    }
  }

  await chats.enterChat(characterId);
  await nextTick();
  settle();
});

onBeforeUnmount(() => {
  chats.saveDraft(characterId, editingKey.value ? stashedDraft : draft.value);
  if (bottomRaf) cancelAnimationFrame(bottomRaf);
});

async function onSend() {
  if (editingKey.value) {
    saveEdit();
    return;
  }
  stick = true;
  const ok = await chats.sendMessage(characterId, draft.value);
  if (ok) draft.value = "";
}

const editingPreview = computed(() => {
  if (!editingKey.value) return null;
  const row = rows.value.find((r) => r.key === editingKey.value);
  return row?.kind === "msg" ? row.m.content.slice(0, 90) : "";
});

function startEdit(m: Message) {
  if (!editingKey.value) stashedDraft = draft.value;
  editingKey.value = keyOf(m);
  draft.value = m.content;
  nextTick(() => composerRef.value?.focus());
}

function cancelEdit() {
  editingKey.value = null;
  draft.value = stashedDraft;
  stashedDraft = "";
}

function saveEdit() {
  const key = editingKey.value;
  const text = draft.value.trim();
  if (!key || !text) return;
  void chats.editMessage(characterId, key, text);
  cancelEdit();
}

function openActions(m: Message) {
  if (m.is_pending || chats.streamingKey === keyOf(m)) return;
  haptic("select");
  sheetMsg.value = m;
}

const sheetCanEdit = computed(() => !chats.isSending);
const sheetCanRegen = computed(
  () =>
    Boolean(sheetMsg.value) &&
    keyOf(sheetMsg.value!) === regenKey.value &&
    hasChat.value &&
    !chats.isSending,
);

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

async function onCopy(m: Message) {
  sheetMsg.value = null;
  await copyText(m.content);
  showToast("Скопировано", "info");
}

function onEdit(m: Message) {
  sheetMsg.value = null;
  startEdit(m);
}

function onRegenerate(m: Message) {
  sheetMsg.value = null;
  stick = true;
  chats.regenerate(characterId, keyOf(m));
}

function onDelete(m: Message) {
  sheetMsg.value = null;
  if (editingKey.value === keyOf(m)) cancelEdit();
  void chats.deleteMessage(characterId, keyOf(m));
}

const onRetry = (m: Message) => chats.retryMessage(characterId, keyOf(m));
const onRegen = (m: Message) => {
  stick = true;
  chats.regenerate(characterId, keyOf(m));
};
const onVariant = (m: Message, dir: -1 | 1) =>
  chats.selectVariant(characterId, keyOf(m), dir);

async function onSelectModel(id: number) {
  const ok = await userStore.selectLlm(id);
  if (!ok) return;
  isModelsOpen.value = false;
  chats.dismissLowBalance();
  const model = userStore.llms.find((m) => m.id === id);
  if (model) showToast(`Модель: ${model.name}`, "info");
}

const openProfile = () =>
  router.push({ name: "character-detail", params: { id: characterId } });
const openWallet = () => router.push({ name: "wallet" });
</script>

<template>
  <div class="chat">
    <ChatHeader
      :character="character"
      :balance="userStore.balance"
      :typing="busyHere"
      :model-name="userStore.activeLlm?.name ?? null"
      @back="goBack(router, '/chats')"
      @photo="isPhotoOpen = true"
      @profile="openProfile"
      @wallet="openWallet"
      @style="isStyleOpen = true"
    />

    <div v-if="failed" class="state">
      <p>Персонаж недоступен или был удалён</p>
      <button type="button" class="btn btn-soft" @click="router.replace('/')">
        В ленту
      </button>
    </div>

    <template v-else>
      <div ref="scrollRef" class="feed scroll-y" @scroll.passive="onScroll">
        <div class="feed-inner">
          <div v-if="chats.isLoadingHistory" class="history-loader">
            <div class="spinner"></div>
          </div>

          <div class="sizer" :style="{ height: `${totalSize}px` }">
            <div
              v-for="item in rendered"
              :key="String(item.vr.key)"
              :ref="measure"
              :data-index="item.vr.index"
              class="vrow"
              :style="{ transform: `translate3d(0, ${item.vr.start}px, 0)` }"
            >
              <div v-if="item.row?.kind === 'intro'" class="intro">
                <img
                  class="intro-ava"
                  :src="character?.photo || '/default-avatar.png'"
                  :alt="character?.name"
                  decoding="async"
                />
                <span class="eyebrow">Начало истории</span>
                <h2 class="intro-name display">{{ character?.name }}</h2>
                <p v-if="character?.tagline" class="intro-tag">
                  {{ character.tagline }}
                </p>
                <span class="intro-hint">
                  <AppIcon name="info" :size="13" />
                  Нажмите на реплику: копировать, изменить, удалить
                </span>
              </div>

              <ChatMessage
                v-else-if="item.row?.kind === 'msg'"
                :message="item.row.m"
                :content="
                  item.row.key === chats.streamingKey
                    ? chats.streamText
                    : item.row.m.content
                "
                :streaming="item.row.key === chats.streamingKey"
                :author="character?.name ?? ''"
                :highlight="prefs.highlightActions"
                :tools="item.row.key === regenKey && !chats.isSending"
                :can-regenerate="hasChat"
                @open="openActions"
                @retry="onRetry"
                @regenerate="onRegen"
                @variant="onVariant"
              />
            </div>
          </div>
        </div>
      </div>

      <transition name="fade">
        <button
          v-if="showJump"
          type="button"
          class="jump icon-btn"
          aria-label="К последним сообщениям"
          @click="jumpDown"
        >
          <AppIcon name="chevron-down" :size="20" />
        </button>
      </transition>

      <ChatComposer
        ref="composerRef"
        v-model="draft"
        :model-name="userStore.activeLlm?.name ?? null"
        :model-cost="userStore.activeLlm?.cost_per_request ?? null"
        :busy="busyHere"
        :blocked="blocked"
        :editing="editingPreview"
        :low-balance="chats.lowBalance"
        @send="onSend"
        @stop="chats.stopGeneration()"
        @models="isModelsOpen = true"
        @cancel-edit="cancelEdit"
        @topup="openWallet"
      />
    </template>

    <MessageActionSheet
      :message="sheetMsg"
      :author="character?.name ?? ''"
      :can-edit="sheetCanEdit"
      :can-regenerate="sheetCanRegen"
      @close="sheetMsg = null"
      @copy="onCopy"
      @edit="onEdit"
      @regenerate="onRegenerate"
      @delete="onDelete"
    />

    <ModelPickerSheet
      :open="isModelsOpen"
      :models="userStore.llms"
      :selected-id="userStore.activeLlm?.id"
      :balance="userStore.balance"
      @close="isModelsOpen = false"
      @select="onSelectModel"
    />

    <BaseSheet
      :open="isStyleOpen"
      title="Вид диалога"
      subtitle="Меняется сразу, сохраняется на устройстве"
      @close="isStyleOpen = false"
    >
      <div class="style-group">
        <span class="eyebrow">Подача</span>
        <div class="layouts">
          <button
            v-for="l in LAYOUTS"
            :key="l.key"
            type="button"
            class="layout"
            :class="{ 'is-active': prefs.chatLayout === l.key }"
            @click="prefs.chatLayout = l.key"
          >
            <span class="layout-art" :class="l.key" aria-hidden="true">
              <i></i><i></i><i></i>
            </span>
            <span class="layout-name">{{ l.label }}</span>
            <span class="layout-hint">{{ l.hint }}</span>
          </button>
        </div>
      </div>

      <div class="style-row">
        <span class="style-label">Размер текста</span>
        <div class="seg">
          <button
            v-for="s in SIZES"
            :key="s.key"
            type="button"
            class="chip"
            :class="{ 'is-active': prefs.chatFontSize === s.key }"
            @click="prefs.chatFontSize = s.key"
          >
            {{ s.label }}
          </button>
        </div>
      </div>

      <label class="style-row">
        <span class="style-label">Выделять *действия*</span>
        <input
          v-model="prefs.highlightActions"
          type="checkbox"
          class="switch"
        />
      </label>
    </BaseSheet>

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
.chat {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--c-bg);
}

.feed {
  position: relative;
  flex: 1;
  min-height: 0;
}

.feed-inner {
  position: relative;
  max-width: var(--reading-max);
  margin: 0 auto;
  padding: 0 16px;
}

.sizer {
  position: relative;
  width: 100%;
}

.vrow {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
}

.history-loader {
  position: absolute;
  z-index: 2;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px;
  border-radius: 50%;
  background: var(--c-s1);
  border: 1px solid var(--c-line);
}

.history-loader .spinner {
  width: 18px;
  height: 18px;
  border-width: 2px;
}

.intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 24px 12px 28px;
  text-align: center;
}

.intro-ava {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  object-fit: cover;
  margin-bottom: 6px;
  background: var(--c-s2);
  box-shadow:
    0 0 0 4px var(--c-s1),
    0 0 0 5px var(--c-line-strong);
}

.intro-name {
  font-size: 28px;
  line-height: 1.1;
}

.intro-tag {
  max-width: 420px;
  font-size: 14px;
  line-height: 1.45;
  color: var(--c-text-2);
}

.intro-hint {
  margin-top: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-text-3);
}

.jump {
  position: absolute;
  z-index: 6;
  right: 16px;
  bottom: calc(132px + var(--safe-bottom));
  box-shadow: var(--shadow-2);
}

.state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--c-text-2);
}

.fade-enter-active,
.fade-leave-active {
  transition:
    opacity var(--t-base) ease,
    transform var(--t-base) var(--ease-out);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translate3d(0, 8px, 0);
}

.style-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.layouts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.layout {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 12px;
  border-radius: var(--r-md);
  background: var(--c-s2);
  border: 1.5px solid transparent;
  text-align: left;
  transition: border-color var(--t-base);
}

.layout.is-active {
  border-color: var(--c-accent);
}

.layout-art {
  width: 100%;
  height: 54px;
  margin-bottom: 6px;
  padding: 8px;
  border-radius: var(--r-sm);
  background: var(--c-bg);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.layout-art i {
  display: block;
  height: 8px;
  border-radius: 4px;
}

.layout-art i:nth-child(1),
.layout-art i:nth-child(3) {
  width: 78%;
  background: var(--c-s3);
}

.layout-art i:nth-child(2) {
  width: 46%;
  align-self: flex-end;
  background: var(--c-accent);
}

.layout-art.novel i:nth-child(1),
.layout-art.novel i:nth-child(3) {
  width: 92%;
  border-radius: 0;
  height: 6px;
  background: var(--c-line-strong);
  box-shadow: -4px 0 0 var(--c-accent-line);
}

.layout-name {
  font-size: 14px;
  font-weight: 800;
}

.layout-hint {
  font-size: 11.5px;
  color: var(--c-text-2);
}

.style-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  border-top: 1px solid var(--c-line);
}

.style-label {
  font-size: 14.5px;
  font-weight: 600;
}

.seg {
  display: flex;
  gap: 6px;
}

.seg .chip {
  width: 40px;
  justify-content: center;
  padding: 0;
}

.switch {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  width: 46px;
  height: 28px;
  flex-shrink: 0;
  border-radius: var(--r-pill);
  background: var(--c-s3);
  cursor: pointer;
  transition: background-color var(--t-base);
}

.switch::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  transition: transform var(--t-base) var(--ease-spring);
}

.switch:checked {
  background: var(--c-accent);
}

.switch:checked::after {
  transform: translate3d(18px, 0, 0);
}
</style>
