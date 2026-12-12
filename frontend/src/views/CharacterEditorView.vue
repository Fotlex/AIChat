<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import {
  createCharacterApi,
  deleteCharacterApi,
  getCharacterById,
  updateCharacterApi,
} from "@/api/charactersApi";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { useToast } from "@/composables/useToast";
import { useTelegram } from "@/composables/useTelegram";
import { compressAvatarImage } from "@/utils/image";
import { goBack } from "@/router/navigation";
import { CREATE_CHARACTER_COST } from "@/constants";
import type { Character, CharacterGender } from "@/types";
import BackButton from "@/components/BackButton.vue";
import CharacterCard from "@/components/CharacterCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

interface Form {
  name: string;
  gender: CharacterGender;
  tagline: string;
  user_story: string;
  system_prompt: string;
  greeting_message: string;
  is_public: boolean;
}

type FieldError = "name" | "system_prompt";

const DRAFT_KEY = "aichat_char_draft_v1";
const LIMIT = {
  name: 64,
  tagline: 160,
  greeting: 1000,
  story: 2000,
  prompt: 4000,
} as const;

const PROMPT_HINTS: { label: string; text: string }[] = [
  { label: "Характер", text: "Характер: " },
  { label: "Манера речи", text: "Манера речи: " },
  { label: "Отношение ко мне", text: "Отношение к собеседнику: " },
  { label: "Табу", text: "Никогда не: " },
  { label: "*Действия*", text: "Описывай действия и эмоции в *звёздочках*." },
];

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const charStore = useCharactersStore();
const { showToast } = useToast();
const { haptic } = useTelegram();

const editId = route.name === "character-edit" ? Number(route.params.id) : null;
const isEdit = editId !== null;

const blank = (): Form => ({
  name: "",
  gender: "F",
  tagline: "",
  user_story: "",
  system_prompt: "",
  greeting_message: "",
  is_public: false,
});

function readDraft(): Form | null {
  if (isEdit) return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...blank(), ...(JSON.parse(raw) as Partial<Form>) } : null;
  } catch {
    return null;
  }
}

const draft = readDraft();
const restoredDraft = ref(
  Boolean(draft && (draft.name || draft.system_prompt)),
);

const form = ref<Form>(draft ?? blank());
const original = ref(JSON.stringify(isEdit ? blank() : blank()));
const avatar = ref<string | null>(null);
const photoUrl = ref<string | null>(null);

const isFetching = ref(isEdit);
const isSaving = ref(false);
const isPhotoBusy = ref(false);
const isDeleting = ref(false);
const confirmDelete = ref(false);
const errors = ref<Partial<Record<FieldError, string>>>({});
const errorMsg = ref("");

let done = false;
let draftTimer: ReturnType<typeof setTimeout> | undefined;

const promptRef = ref<HTMLTextAreaElement | null>(null);

const isDirty = computed(
  () => avatar.value !== null || JSON.stringify(form.value) !== original.value,
);

const cantAfford = computed(
  () =>
    !isEdit &&
    Boolean(userStore.currentUser) &&
    userStore.balance < CREATE_CHARACTER_COST,
);

const preview = computed<Character>(() => ({
  id: editId ?? 0,
  name: form.value.name.trim() || "Имя героя",
  gender: form.value.gender,
  tagline:
    form.value.tagline.trim() || "Короткая фраза, которая зацепит в ленте",
  user_story: "",
  photo: avatar.value ?? photoUrl.value,
  author_id: userStore.currentUser?.id ?? null,
  author_name: userStore.currentUser?.username ?? null,
  likes_count: 0,
  is_favorite: false,
  greeting_message: null,
  chat_id: null,
  moderation_status: form.value.is_public ? "pending" : "private",
}));

onMounted(async () => {
  if (!isEdit || editId === null) return;
  try {
    await userStore.bootstrap();
    let c = charStore.getCachedCharacter(editId);
    if (!c || c.system_prompt === undefined) {
      c = await getCharacterById(editId);
      charStore.cacheCharacter(c);
    }
    if (c.author_id !== userStore.currentUser?.id) {
      showToast("Можно редактировать только своих персонажей", "error");
      done = true;
      router.replace({ name: "character-detail", params: { id: editId } });
      return;
    }
    form.value = {
      name: c.name || "",
      gender: c.gender || "F",
      tagline: c.tagline || "",
      user_story: c.user_story || "",
      system_prompt: c.system_prompt || "",
      greeting_message: c.greeting_message || "",
      is_public: Boolean(c.is_public),
    };
    original.value = JSON.stringify(form.value);
    photoUrl.value = c.photo;
  } catch {
    showToast("Не удалось загрузить персонажа", "error");
    done = true;
    goBack(router);
  } finally {
    isFetching.value = false;
  }
});

function writeDraft() {
  if (isEdit || done) return;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form.value));
  } catch {}
}

function clearDraft() {
  clearTimeout(draftTimer);
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

if (!isEdit) {
  watch(
    form,
    () => {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(writeDraft, 600);
    },
    { deep: true },
  );
}

onBeforeUnmount(() => {
  clearTimeout(draftTimer);
  if (isDirty.value) writeDraft();
});

function resetDraft() {
  clearDraft();
  form.value = blank();
  restoredDraft.value = false;
}

onBeforeRouteLeave(() => {
  if (!isEdit || done || !isDirty.value) return true;
  return window.confirm("Изменения не сохранены. Выйти без сохранения?");
});

watch(
  () => [form.value.name, form.value.system_prompt],
  () => {
    if (errors.value.name || errors.value.system_prompt) errors.value = {};
  },
);

async function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  isPhotoBusy.value = true;
  try {
    avatar.value = await compressAvatarImage(file, 640, 0.82);
  } catch {
    showToast("Не удалось обработать изображение", "error");
  } finally {
    isPhotoBusy.value = false;
  }
}

function focusPromptEnd() {
  nextTick(() => {
    const el = promptRef.value;
    if (!el) return;
    el.focus();
    const n = el.value.length;
    el.setSelectionRange(n, n);
  });
}

function insertHint(text: string) {
  const p = form.value.system_prompt;
  const sep = !p || p.endsWith("\n") ? "" : "\n";
  form.value.system_prompt = `${p}${sep}${text}`.slice(0, LIMIT.prompt);
  focusPromptEnd();
}

function fillTemplate() {
  const name = form.value.name.trim() || "персонаж";
  form.value.system_prompt = [
    `Ты — ${name}.`,
    "Характер: ",
    "Манера речи: ",
    "Отношение к собеседнику: ",
    "Описывай действия и эмоции в *звёздочках*.",
  ].join("\n");
  focusPromptEnd();
}

function validate(): boolean {
  const next: Partial<Record<FieldError, string>> = {};
  if (!form.value.name.trim()) next.name = "Дайте герою имя";
  if (form.value.system_prompt.trim().length < 10)
    next.system_prompt = "Опишите характер хотя бы парой фраз";
  errors.value = next;
  if (Object.keys(next).length) {
    haptic("error");
    return false;
  }
  return true;
}

async function submit() {
  errorMsg.value = "";
  if (!validate()) return;
  if (cantAfford.value) {
    errorMsg.value = `Нужно ${CREATE_CHARACTER_COST} кристаллов`;
    haptic("warning");
    return;
  }

  const payload = {
    name: form.value.name.trim(),
    gender: form.value.gender,
    tagline: form.value.tagline.trim(),
    user_story: form.value.user_story.trim(),
    system_prompt: form.value.system_prompt.trim(),
    greeting_message: form.value.greeting_message.trim(),
    is_public: form.value.is_public,
  };

  isSaving.value = true;
  try {
    if (isEdit && editId !== null) {
      const updated = await updateCharacterApi(editId, {
        ...payload,
        ...(avatar.value ? { avatar: avatar.value } : {}),
      });
      const current = charStore.getCachedCharacter(editId);
      if (current) charStore.cacheCharacter({ ...current, ...updated });
      charStore.invalidateTab("my");
      done = true;
      haptic("success");
      showToast("Изменения сохранены", "success");
      goBack(router, `/character/${editId}`);
    } else {
      const res = await createCharacterApi({
        ...payload,
        avatar: avatar.value,
      });
      if (userStore.currentUser)
        userStore.currentUser.balance = res.new_balance;
      charStore.invalidateTab("my");
      done = true;
      clearDraft();
      haptic("success");
      showToast(
        payload.is_public ? "Герой отправлен на проверку" : "Герой создан",
        "success",
      );
      router.replace({ name: "character-detail", params: { id: res.id } });
    }
  } catch (e: unknown) {
    errorMsg.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Не удалось сохранить";
    haptic("error");
  } finally {
    isSaving.value = false;
  }
}

async function onDelete() {
  if (editId === null || isDeleting.value) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    haptic("warning");
    return;
  }
  isDeleting.value = true;
  try {
    await deleteCharacterApi(editId);
    charStore.removeCharacterLocally(editId);
    charStore.invalidateTab("my");
    done = true;
    showToast("Персонаж удалён", "info");
    router.replace("/");
  } catch {
    showToast("Не удалось удалить персонажа", "error");
  } finally {
    isDeleting.value = false;
  }
}
</script>

<template>
  <div class="editor page-in">
    <header class="bar">
      <BackButton @click="goBack(router)" />
      <h1 class="bar-title display">
        {{ isEdit ? "Редактор" : "Новый герой" }}
      </h1>
      <span v-if="!isEdit" class="cost-chip">
        {{ CREATE_CHARACTER_COST }}
        <CurrencyMark :size="13" />
      </span>
      <span v-else-if="isDirty" class="dirty-chip">Не сохранено</span>
    </header>

    <div v-if="isFetching" class="center">
      <div class="spinner"></div>
    </div>

    <template v-else>
      <div class="scroll scroll-y">
        <div class="layout">
          <aside class="preview-col">
            <label class="preview" :class="{ busy: isPhotoBusy }">
              <input type="file" accept="image/*" hidden @change="onPhoto" />
              <span class="preview-card">
                <CharacterCard :character="preview" show-moderation />
              </span>
              <span v-if="isPhotoBusy" class="preview-spin">
                <span class="spinner"></span>
              </span>
            </label>
            <div class="preview-side">
              <span class="eyebrow">Карточка в ленте</span>
              <p class="preview-hint">
                Нажмите на карточку, чтобы выбрать фото. Оно сожмётся на
                устройстве до лёгкого размера.
              </p>
              <label class="btn btn-soft btn-sm photo-btn">
                <input type="file" accept="image/*" hidden @change="onPhoto" />
                <AppIcon name="image" :size="15" />
                {{ preview.photo ? "Сменить фото" : "Загрузить фото" }}
              </label>
            </div>
          </aside>

          <div class="form">
            <p v-if="restoredDraft" class="draft">
              <AppIcon name="info" :size="15" />
              <span>Восстановлен черновик</span>
              <button type="button" class="draft-reset" @click="resetDraft">
                Начать заново
              </button>
            </p>

            <section class="sec">
              <div class="eyebrow">Облик</div>

              <div class="fld">
                <div class="lbl">
                  <label for="f-name">Имя</label>
                  <span class="counter"
                    >{{ form.name.length }}/{{ LIMIT.name }}</span
                  >
                </div>
                <input
                  id="f-name"
                  v-model="form.name"
                  class="field"
                  :class="{ invalid: errors.name }"
                  :maxlength="LIMIT.name"
                  placeholder="Например, Аврора"
                  autocomplete="off"
                />
                <p v-if="errors.name" class="err">{{ errors.name }}</p>
              </div>

              <div class="fld">
                <span class="lbl-text">Пол</span>
                <div class="segmented">
                  <button
                    type="button"
                    :class="{ 'is-active': form.gender === 'F' }"
                    @click="form.gender = 'F'"
                  >
                    Девушка
                  </button>
                  <button
                    type="button"
                    :class="{ 'is-active': form.gender === 'M' }"
                    @click="form.gender = 'M'"
                  >
                    Парень
                  </button>
                </div>
              </div>

              <div class="fld">
                <div class="lbl">
                  <label for="f-tag">Слоган на карточке</label>
                  <span class="counter">
                    {{ form.tagline.length }}/{{ LIMIT.tagline }}
                  </span>
                </div>
                <input
                  id="f-tag"
                  v-model="form.tagline"
                  class="field"
                  :maxlength="LIMIT.tagline"
                  placeholder="Хакер с крыши Нео-Токио, который никому не верит"
                />
              </div>
            </section>

            <section class="sec">
              <div class="eyebrow">Голос и характер</div>

              <div class="fld">
                <div class="lbl">
                  <label for="f-prompt">Инструкция для ИИ</label>
                  <span class="counter">
                    {{ form.system_prompt.length }}/{{ LIMIT.prompt }}
                  </span>
                </div>
                <p class="help">
                  Видит только модель. Опишите личность, манеру речи и границы.
                </p>
                <textarea
                  id="f-prompt"
                  ref="promptRef"
                  v-model="form.system_prompt"
                  class="field"
                  :class="{ invalid: errors.system_prompt }"
                  rows="6"
                  :maxlength="LIMIT.prompt"
                  placeholder="Ты — Аврора. Дерзкая, но заботливая…"
                ></textarea>
                <div class="hints no-scrollbar">
                  <button
                    v-if="!form.system_prompt.trim()"
                    type="button"
                    class="chip accent"
                    @click="fillTemplate"
                  >
                    <AppIcon name="sparkles" :size="14" />
                    Шаблон
                  </button>
                  <button
                    v-for="h in PROMPT_HINTS"
                    :key="h.label"
                    type="button"
                    class="chip"
                    @click="insertHint(h.text)"
                  >
                    + {{ h.label }}
                  </button>
                </div>
                <p v-if="errors.system_prompt" class="err">
                  {{ errors.system_prompt }}
                </p>
              </div>

              <div class="fld">
                <div class="lbl">
                  <label for="f-greet">Первая реплика</label>
                  <span class="counter">
                    {{ form.greeting_message.length }}/{{ LIMIT.greeting }}
                  </span>
                </div>
                <p class="help">
                  С неё начнётся каждый новый диалог и «Сцена дня» в ленте.
                </p>
                <textarea
                  id="f-greet"
                  v-model="form.greeting_message"
                  class="field chat-font"
                  rows="3"
                  :maxlength="LIMIT.greeting"
                  placeholder="*отрывается от экрана* Долго же ты шёл…"
                ></textarea>
              </div>
            </section>

            <section class="sec">
              <div class="eyebrow">История</div>
              <div class="fld">
                <div class="lbl">
                  <label for="f-story">Для страницы персонажа</label>
                  <span class="counter">
                    {{ form.user_story.length }}/{{ LIMIT.story }}
                  </span>
                </div>
                <textarea
                  id="f-story"
                  v-model="form.user_story"
                  class="field"
                  rows="4"
                  :maxlength="LIMIT.story"
                  placeholder="Предыстория, атмосфера, завязка — то, что увидят все"
                ></textarea>
              </div>
            </section>

            <section class="sec">
              <div class="eyebrow">Видимость</div>
              <div class="vis" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  class="vis-opt"
                  :class="{ 'is-active': !form.is_public }"
                  :aria-checked="!form.is_public"
                  @click="form.is_public = false"
                >
                  <AppIcon name="lock" :size="19" />
                  <span class="vis-title">Только я</span>
                  <span class="vis-sub">Доступен сразу, виден только вам</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  class="vis-opt"
                  :class="{ 'is-active': form.is_public }"
                  :aria-checked="form.is_public"
                  @click="form.is_public = true"
                >
                  <AppIcon name="globe" :size="19" />
                  <span class="vis-title">В каталог</span>
                  <span class="vis-sub">Появится в ленте после проверки</span>
                </button>
              </div>
            </section>

            <section v-if="isEdit" class="sec">
              <button
                type="button"
                class="btn btn-danger btn-block"
                :disabled="isDeleting"
                @click="onDelete"
              >
                <AppIcon name="trash" :size="16" />
                {{
                  confirmDelete
                    ? "Удалить навсегда? Нажмите ещё раз"
                    : "Удалить персонажа"
                }}
              </button>
            </section>
          </div>
        </div>
      </div>

      <footer class="cta">
        <div class="cta-inner">
          <p v-if="errorMsg" class="cta-err">
            {{ errorMsg }}
            <button
              v-if="cantAfford"
              type="button"
              class="cta-link"
              @click="router.push({ name: 'wallet' })"
            >
              Пополнить
            </button>
          </p>
          <button
            type="button"
            class="btn btn-primary btn-lg btn-block"
            :disabled="isSaving || (isEdit && !isDirty)"
            @click="submit"
          >
            <span v-if="isSaving" class="spinner"></span>
            <template v-else-if="isEdit">Сохранить изменения</template>
            <template v-else>
              Создать за {{ CREATE_CHARACTER_COST }}
              <CurrencyMark :size="17" />
            </template>
          </button>
        </div>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.editor {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.bar {
  flex-shrink: 0;
  height: calc(var(--header-h) + var(--safe-top));
  padding: var(--safe-top) 16px 0;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 1040px;
  width: 100%;
  margin: 0 auto;
}

.bar-title {
  flex: 1;
  font-size: 24px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cost-chip,
.dirty-chip {
  flex-shrink: 0;
  height: 28px;
  padding: 0 11px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: var(--r-pill);
  font-size: 12.5px;
  font-weight: 800;
}

.cost-chip {
  background: var(--c-s2);
  border: 1px solid var(--c-line);
}

.dirty-chip {
  background: var(--c-warn-soft);
  color: var(--c-warn);
}

.center {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.scroll {
  flex: 1;
  min-height: 0;
  padding: 8px 16px 132px;
}

.layout {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.preview-col {
  display: flex;
  gap: 14px;
  align-items: stretch;
}

.preview {
  position: relative;
  width: 138px;
  flex-shrink: 0;
  aspect-ratio: 1 / 1.38;
  cursor: pointer;
}

.preview-card {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  border-radius: var(--r-lg);
  box-shadow: 0 0 0 1px var(--c-line-strong);
}

.preview-spin {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-lg);
  background: rgba(10, 10, 8, 0.55);
}

.preview-side {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 8px;
}

.preview-hint {
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--c-text-2);
}

.photo-btn {
  cursor: pointer;
}

.form {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 26px;
}

.draft {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r-md);
  background: var(--c-accent-soft);
  font-size: 13px;
  font-weight: 600;
}

.draft-reset {
  margin-left: auto;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-text-2);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.sec {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fld {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.lbl {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.lbl label,
.lbl-text {
  font-size: 13.5px;
  font-weight: 700;
}

.help {
  margin-top: -3px;
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--c-text-3);
}

.field.invalid {
  border-color: var(--c-danger);
}

.chat-font {
  font-family: var(--chat-font);
}

.err {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-danger);
}

.hints {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  margin: 0 -16px;
  padding: 0 16px;
}

.chip.accent {
  color: var(--c-accent-ink);
  background: var(--c-accent);
  border-color: transparent;
}

.vis {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.vis-opt {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px;
  border-radius: var(--r-md);
  background: var(--c-s1);
  border: 1.5px solid var(--c-line);
  color: var(--c-text-2);
  text-align: left;
  transition:
    border-color var(--t-base),
    color var(--t-base);
}

.vis-opt.is-active {
  border-color: var(--c-accent);
  color: var(--c-text);
}

.vis-title {
  margin-top: 4px;
  font-size: 14.5px;
  font-weight: 800;
  color: var(--c-text);
}

.vis-sub {
  font-size: 12px;
  line-height: 1.35;
}

.cta {
  position: absolute;
  z-index: 5;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 24px 16px calc(14px + var(--safe-bottom));
  background: linear-gradient(180deg, transparent 0%, var(--c-bg) 34%);
  pointer-events: none;
}

.cta-inner {
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: auto;
}

.cta-err {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--c-danger);
}

.cta-link {
  color: var(--c-accent);
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 3px;
}

@media (min-width: 860px) {
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    align-items: start;
    gap: 40px;
  }

  .preview-col {
    order: 2;
    position: sticky;
    top: 8px;
    flex-direction: column;
  }

  .preview {
    width: 100%;
  }

  .cta-inner {
    max-width: 1040px;
    align-items: flex-end;
  }

  .cta-inner .btn {
    width: 320px;
  }
}
</style>
