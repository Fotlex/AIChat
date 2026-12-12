<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const props = defineProps<{
  modelName: string | null;
  modelCost: number | null;
  /** this chat is streaming → stop button */
  busy: boolean;
  /** another chat is streaming → sending disabled */
  blocked: boolean;
  /** preview of message being edited, null = not editing */
  editing: string | null;
  lowBalance: boolean;
}>();

const text = defineModel<string>({ required: true });

const emit = defineEmits<{
  (e: "send"): void;
  (e: "stop"): void;
  (e: "models"): void;
  (e: "cancel-edit"): void;
  (e: "topup"): void;
}>();

const MAX_H = 168;
const NATIVE_AUTOSIZE =
  typeof CSS !== "undefined" &&
  Boolean(CSS.supports?.("field-sizing", "content"));
const ENTER_SENDS =
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);

const areaRef = ref<HTMLTextAreaElement | null>(null);

const isEditing = computed(() => props.editing !== null);
const canSubmit = computed(
  () => props.busy || (!props.blocked && text.value.trim().length > 0),
);
const sendIcon = computed(() =>
  props.busy ? "stop" : isEditing.value ? "check" : "arrow-up",
);

function autosize() {
  if (NATIVE_AUTOSIZE) return;
  const el = areaRef.value;
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, MAX_H)}px`;
}

watch(text, () => nextTick(autosize));
onMounted(autosize);

function submit() {
  if (props.busy) {
    emit("stop");
    return;
  }
  if (!text.value.trim() || props.blocked) return;
  emit("send");
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== "Enter" || e.isComposing) return;
  const shouldSend = ENTER_SENDS ? !e.shiftKey : e.metaKey || e.ctrlKey;
  if (shouldSend) {
    e.preventDefault();
    submit();
  }
}

function insertAction() {
  const el = areaRef.value;
  if (!el) return;
  const value = text.value;
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? start;
  const selected = value.slice(start, end);
  text.value = `${value.slice(0, start)}*${selected}*${value.slice(end)}`;
  const caret = selected ? end + 2 : start + 1;
  nextTick(() => {
    el.focus();
    el.setSelectionRange(caret, caret);
  });
}

defineExpose({
  focus() {
    const el = areaRef.value;
    if (!el) return;
    el.focus();
    const n = el.value.length;
    el.setSelectionRange(n, n);
  },
});
</script>

<template>
  <footer class="composer">
    <div class="inner">
      <transition name="bar">
        <div v-if="isEditing" class="bar">
          <AppIcon name="edit" :size="16" class="bar-ico" />
          <div class="bar-text">
            <span class="bar-title">Редактирование</span>
            <span class="bar-sub">{{ editing }}</span>
          </div>
          <button
            type="button"
            class="icon-btn sm"
            aria-label="Отменить редактирование"
            @click="emit('cancel-edit')"
          >
            <AppIcon name="close" :size="15" />
          </button>
        </div>

        <div v-else-if="lowBalance" class="bar warn">
          <CurrencyMark :size="18" />
          <div class="bar-text">
            <span class="bar-title">Не хватает кристаллов</span>
            <span class="bar-sub">
              Ответ стоит {{ modelCost ?? "—" }} — пополните баланс или смените
              модель
            </span>
          </div>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            @click="emit('topup')"
          >
            Пополнить
          </button>
        </div>
      </transition>

      <div class="box" :class="{ editing: isEditing }">
        <textarea
          ref="areaRef"
          v-model="text"
          class="area"
          rows="1"
          enterkeyhint="send"
          :placeholder="isEditing ? 'Новый текст сообщения' : 'Ваша реплика…'"
          @keydown="onKeydown"
        ></textarea>

        <div class="row">
          <button
            type="button"
            class="model"
            aria-label="Выбрать модель"
            @click="emit('models')"
          >
            <AppIcon name="cpu" :size="14" class="model-ico" />
            <span class="model-name">{{ modelName ?? "Модель" }}</span>
            <span v-if="modelCost" class="model-cost">
              {{ modelCost }}
              <CurrencyMark :size="11" />
            </span>
            <AppIcon name="chevron-down" :size="13" />
          </button>

          <button
            type="button"
            class="tool"
            title="Действие в звёздочках"
            aria-label="Вставить действие"
            @mousedown.prevent
            @click="insertAction"
          >
            <span class="star">*</span>
            действие
          </button>

          <button
            type="button"
            class="send"
            :class="{ stop: busy }"
            :disabled="!canSubmit"
            :aria-label="
              busy ? 'Остановить' : isEditing ? 'Сохранить' : 'Отправить'
            "
            @mousedown.prevent
            @click="submit"
          >
            <AppIcon :name="sendIcon" :size="18" :stroke="2.3" />
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.composer {
  position: relative;
  z-index: 5;
  flex-shrink: 0;
  padding: 6px 12px calc(10px + var(--safe-bottom));
  background: linear-gradient(180deg, transparent 0%, var(--c-bg) 22%);
}

.inner {
  max-width: var(--reading-max);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 14px;
  border-radius: var(--r-md);
  background: var(--c-s1);
  border: 1px solid var(--c-accent-line);
}

.bar.warn {
  border-color: rgba(251, 191, 36, 0.4);
  background: var(--c-warn-soft);
}

.bar-ico {
  color: var(--c-accent);
}

.bar-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.bar-title {
  font-size: 13px;
  font-weight: 800;
}

.bar-sub {
  font-size: 12px;
  color: var(--c-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bar-enter-active,
.bar-leave-active {
  transition:
    opacity var(--t-base) ease,
    transform var(--t-base) var(--ease-out);
}
.bar-enter-from,
.bar-leave-to {
  opacity: 0;
  transform: translate3d(0, 8px, 0);
}

.box {
  border-radius: 24px;
  background: var(--c-s1);
  border: 1px solid var(--c-line-strong);
  box-shadow: var(--shadow-1);
  transition: border-color var(--t-base);
}

.box:focus-within,
.box.editing {
  border-color: var(--c-accent-line);
}

.area {
  display: block;
  width: 100%;
  min-height: 46px;
  max-height: 168px;
  padding: 13px 16px 4px;
  border: 0;
  background: transparent;
  color: var(--c-text);
  line-height: 1.45;
  resize: none;
  outline: none;
  field-sizing: content;
}

.area::placeholder {
  color: var(--c-text-3);
}

.row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px 6px 8px;
}

.model,
.tool {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border-radius: var(--r-pill);
  background: var(--c-s2);
  color: var(--c-text-2);
  font-size: 12.5px;
  font-weight: 700;
  min-width: 0;
}

.model {
  max-width: 58%;
}

.model-ico {
  color: var(--c-accent);
}

.model-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--c-text);
}

.model-cost {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.star {
  font-size: 17px;
  font-weight: 900;
  line-height: 1;
  margin-top: 4px;
  color: var(--c-accent);
}

.send {
  margin-left: auto;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent);
  color: var(--c-accent-ink);
  transition:
    transform var(--t-fast) var(--ease-out),
    opacity var(--t-base);
}

.send:active {
  transform: scale(0.9);
}

.send:disabled {
  opacity: 0.35;
}

.send.stop {
  background: var(--c-text);
  color: var(--c-bg);
}

@media (max-width: 360px) {
  .tool {
    padding: 0 9px;
    font-size: 0;
  }
  .tool .star {
    font-size: 17px;
  }
}
</style>
