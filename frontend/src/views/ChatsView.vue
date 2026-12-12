<script setup lang="ts">
import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from "vue";
import { useRouter } from "vue-router";
import { useVirtualizer } from "@tanstack/vue-virtual";
import { useChatsStore } from "@/store/chats";
import { TAB_RESELECT_EVENT } from "@/router/navigation";
import { plainPreview } from "@/utils/format";
import type { Chat } from "@/types";
import ChatRow from "@/components/chat/ChatRow.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

defineOptions({ name: "ChatsView" });

const ROW_H = 76;

const store = useChatsStore();
const router = useRouter();

const query = ref("");
const openId = ref<string | null>(null);

const scrollRef = ref<HTMLElement | null>(null);
const headRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
const scrollMargin = ref(0);

const q = computed(() => query.value.trim().toLowerCase());

const filtered = computed<Chat[]>(() => {
  const list = store.chatsList;
  if (!q.value) return list;
  return list.filter(
    (c) =>
      c.character.name.toLowerCase().includes(q.value) ||
      (c.last_message?.content || "").toLowerCase().includes(q.value),
  );
});

const resume = computed<Chat | null>(() =>
  q.value ? null : (store.chatsList[0] ?? null),
);

const items = computed(() =>
  resume.value ? filtered.value.slice(1) : filtered.value,
);

const resumeText = computed(() =>
  plainPreview(resume.value?.last_message?.content),
);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: items.value.length,
    getScrollElement: () => scrollRef.value,
    estimateSize: () => ROW_H,
    overscan: 6,
    scrollMargin: scrollMargin.value,
    getItemKey: (i: number) => items.value[i]?.id ?? i,
  })),
);

const virtualRows = computed(() => virtualizer.value.getVirtualItems());
const totalSize = computed(() => virtualizer.value.getTotalSize());

watch(virtualRows, (rows) => {
  const last = rows[rows.length - 1];
  if (
    last &&
    !q.value &&
    store.chatsNextCursor &&
    last.index >= items.value.length - 5
  ) {
    store.fetchChatsList(true);
  }
});

function relayout() {
  scrollMargin.value = listRef.value?.offsetTop ?? 0;
}

let ro: ResizeObserver | null = null;

onMounted(() => {
  relayout();
  ro = new ResizeObserver(relayout);
  if (headRef.value) ro.observe(headRef.value);
});

const onReselect = (e: Event) => {
  if ((e as CustomEvent<string>).detail === "chats") {
    scrollRef.value?.scrollTo({ top: 0, behavior: "smooth" });
  }
};

onActivated(() => {
  window.addEventListener(TAB_RESELECT_EVENT, onReselect);
  if (!store.isChatsLoaded) store.fetchChatsList(false);
  relayout();
});

onDeactivated(() => {
  window.removeEventListener(TAB_RESELECT_EVENT, onReselect);
  openId.value = null;
});

onBeforeUnmount(() => {
  window.removeEventListener(TAB_RESELECT_EVENT, onReselect);
  ro?.disconnect();
});

const openChat = (chat: Chat) => {
  openId.value = null;
  router.push({ name: "chat", params: { id: chat.character.id } });
};

const onSwipe = (chat: Chat, open: boolean) => {
  openId.value = open
    ? chat.id
    : openId.value === chat.id
      ? null
      : openId.value;
};

const onDelete = (chat: Chat) => {
  openId.value = null;
  void store.removeChat(chat);
};
</script>

<template>
  <div class="chats page-in">
    <div ref="scrollRef" class="scroll scroll-y">
      <div ref="headRef" class="frame head">
        <label class="search">
          <AppIcon name="search" :size="16" class="search-ico" />
          <input
            v-model="query"
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            placeholder="Поиск по диалогам"
          />
          <button
            v-if="query"
            type="button"
            class="clear"
            aria-label="Очистить"
            @click="query = ''"
          >
            <AppIcon name="close" :size="14" />
          </button>
        </label>

        <article v-if="resume" class="resume" @click="openChat(resume)">
          <img
            class="resume-bg"
            :src="resume.character.photo || '/default-avatar.png'"
            :alt="resume.character.name"
            decoding="async"
            draggable="false"
          />
          <div class="resume-shade" aria-hidden="true"></div>
          <div class="resume-body">
            <span class="resume-eyebrow">Продолжить историю</span>
            <h2 class="resume-name display">{{ resume.character.name }}</h2>
            <p v-if="resumeText" class="resume-last">{{ resumeText }}</p>
          </div>
          <span class="resume-go" aria-hidden="true">
            <AppIcon name="chevron-right" :size="22" :stroke="2.2" />
          </span>
        </article>

        <div v-if="items.length" class="list-title eyebrow">
          {{ q ? "Найдено" : "Все диалоги" }} · {{ filtered.length }}
        </div>
      </div>

      <div ref="listRef" class="frame">
        <div
          v-if="!store.isChatsLoaded && store.isChatsLoading"
          class="skeletons"
        >
          <div v-for="n in 6" :key="n" class="skeleton sk-row"></div>
        </div>

        <div
          v-else-if="store.isChatsLoaded && filtered.length === 0"
          class="state"
        >
          <AppIcon
            :name="q ? 'search' : 'chats'"
            :size="30"
            class="state-ico"
          />
          <template v-if="q">
            <p>По запросу «{{ query }}» ничего нет</p>
          </template>
          <template v-else>
            <p class="state-title display">Пока тихо</p>
            <p>Выберите персонажа в ленте — диалог появится здесь</p>
            <button
              type="button"
              class="btn btn-primary"
              @click="router.push('/')"
            >
              <AppIcon name="compass" :size="18" />
              Открыть ленту
            </button>
          </template>
        </div>

        <div v-else class="sizer" :style="{ height: `${totalSize}px` }">
          <div
            v-for="vr in virtualRows"
            :key="String(vr.key)"
            class="vrow"
            :style="{
              transform: `translate3d(0, ${vr.start - scrollMargin}px, 0)`,
            }"
          >
            <ChatRow
              v-if="items[vr.index]"
              :chat="items[vr.index]!"
              :open="openId === items[vr.index]!.id"
              @select="openChat"
              @delete="onDelete"
              @swipe="(o) => onSwipe(items[vr.index]!, o)"
            />
          </div>
        </div>

        <div
          v-if="store.isChatsLoading && store.chatsList.length > 0"
          class="more-loader"
        >
          <div class="spinner"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chats {
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.scroll {
  height: 100%;
  padding: 4px 16px var(--dock-space, 24px);
}

.frame {
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
}

.head {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 12px;
}

.search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  transition: border-color var(--t-base);
}

.search:focus-within {
  border-color: var(--c-accent-line);
}

.search-ico {
  color: var(--c-text-3);
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  outline: none;
  color: var(--c-text);
}

.search input::-webkit-search-cancel-button {
  display: none;
}

.clear {
  display: flex;
  padding: 4px;
  color: var(--c-text-3);
}

.resume {
  position: relative;
  height: 156px;
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--c-s2);
  cursor: pointer;
  isolation: isolate;
  contain: layout paint;
  transition: transform var(--t-fast) var(--ease-out);
}

.resume:active {
  transform: scale(0.985);
}

.resume-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 25%;
}

.resume-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(8, 8, 6, 0.88) 0%,
    rgba(8, 8, 6, 0.55) 55%,
    rgba(8, 8, 6, 0.2) 100%
  );
}

.resume-body {
  position: absolute;
  left: 16px;
  right: 70px;
  bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #fff;
}

.resume-eyebrow {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--c-accent);
}

.resume-name {
  font-size: 26px;
  line-height: 1.05;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.resume-last {
  font-size: 13px;
  line-height: 1.4;
  color: rgba(240, 240, 232, 0.8);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.resume-go {
  position: absolute;
  right: 16px;
  bottom: 16px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent);
  color: var(--c-accent-ink);
}

.list-title {
  padding: 4px 2px 0;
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
  height: 76px;
  padding-bottom: 8px;
}

.skeletons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sk-row {
  height: 68px;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 56px 24px;
  text-align: center;
  color: var(--c-text-2);
  font-size: 14px;
  line-height: 1.5;
}

.state-ico {
  color: var(--c-text-3);
}

.state-title {
  font-size: 24px;
  color: var(--c-text);
}

.state .btn {
  margin-top: 8px;
}

.more-loader {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
</style>
