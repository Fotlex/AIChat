<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  createCharacterApi,
  deleteCharacterApi,
  getCharacterById,
  updateCharacterApi,
} from "@/api/charactersApi";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { useToast } from "@/composables/useToast";
import { compressAvatarImage } from "@/utils/image";
import BackButton from "@/components/BackButton.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import type { CharacterGender } from "@/types";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const charStore = useCharactersStore();
const { showToast } = useToast();

const editId = computed(() =>
  route.name === "character-edit" ? Number(route.params.id) : null,
);
const isEditMode = computed(() => editId.value !== null);

const formData = ref({
  name: "",
  gender: "F" as CharacterGender,
  tagline: "",
  user_story: "",
  system_prompt: "",
  greeting_message: "",
  avatar: null as string | null,
  is_public: false,
});

const existingPhotoUrl = ref<string | null>(null);
const isLoading = ref(false);
const isFetching = ref(false);
const isDeleting = ref(false);
const confirmDelete = ref(false);
const errorMsg = ref("");

const previewPhoto = computed(
  () => formData.value.avatar || existingPhotoUrl.value,
);

onMounted(async () => {
  if (!isEditMode.value || !editId.value) return;

  isFetching.value = true;
  try {
    if (!userStore.currentUser) await userStore.fetchUser();
    let char = charStore.getCachedCharacter(editId.value);
    if (!char || char.system_prompt === undefined) {
      char = await getCharacterById(editId.value);
      charStore.cacheCharacter(char);
    }

    if (char.author_id !== userStore.currentUser?.id) {
      showToast("Можно редактировать только своих персонажей", "error");
      router.replace({
        name: "character-detail",
        params: { id: editId.value },
      });
      return;
    }

    formData.value = {
      name: char.name || "",
      gender: char.gender || "F",
      tagline: char.tagline || "",
      user_story: char.user_story || "",
      system_prompt: char.system_prompt || "",
      greeting_message: char.greeting_message || "",
      avatar: null,
      is_public: Boolean(char.is_public),
    };
    existingPhotoUrl.value = char.photo;
  } catch {
    showToast("Не удалось загрузить данные персонажа", "error");
    router.back();
  } finally {
    isFetching.value = false;
  }
});

const onFileChange = async (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    formData.value.avatar = await compressAvatarImage(file, 640, 0.82);
  } catch {
    showToast("Не удалось обработать изображение", "error");
  }
};

const submit = async () => {
  if (!formData.value.name.trim()) {
    errorMsg.value = "Укажите имя персонажа";
    return;
  }
  if (!isEditMode.value && !formData.value.system_prompt.trim()) {
    errorMsg.value = "Опишите характер (системный промпт)";
    return;
  }

  isLoading.value = true;
  errorMsg.value = "";

  try {
    if (isEditMode.value && editId.value) {
      const updated = await updateCharacterApi(editId.value, {
        name: formData.value.name.trim(),
        gender: formData.value.gender,
        tagline: formData.value.tagline.trim(),
        user_story: formData.value.user_story.trim(),
        system_prompt: formData.value.system_prompt.trim(),
        greeting_message: formData.value.greeting_message.trim(),
        is_public: formData.value.is_public,
        ...(formData.value.avatar ? { avatar: formData.value.avatar } : {}),
      });

      const current = charStore.getCachedCharacter(editId.value);
      if (current) {
        charStore.cacheCharacter({ ...current, ...updated });
      }
      userStore.isSettingsLoaded = false;
      charStore.invalidateTab("my");
      showToast("Изменения сохранены", "success");
      router.replace({
        name: "character-detail",
        params: { id: editId.value },
      });
    } else {
      const res = await createCharacterApi({
        ...formData.value,
        name: formData.value.name.trim(),
        tagline: formData.value.tagline.trim(),
        user_story: formData.value.user_story.trim(),
        system_prompt: formData.value.system_prompt.trim(),
        greeting_message: formData.value.greeting_message.trim(),
      });

      if (userStore.currentUser) {
        userStore.currentUser.balance = res.new_balance;
      }
      userStore.isSettingsLoaded = false;
      charStore.invalidateTab("my");

      showToast(
        formData.value.is_public
          ? "Персонаж отправлен на модерацию!"
          : "Приватный персонаж создан!",
        "success",
      );

      router.replace({ name: "character-detail", params: { id: res.id } });
    }
  } catch (e: unknown) {
    errorMsg.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error || "Ошибка сохранения";
  } finally {
    isLoading.value = false;
  }
};

const handleDelete = async () => {
  if (!editId.value || isDeleting.value) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }

  isDeleting.value = true;
  try {
    await deleteCharacterApi(editId.value);
    charStore.removeCharacterLocally(editId.value);
    userStore.isSettingsLoaded = false;
    showToast("Персонаж удалён", "info");
    router.replace("/");
  } catch {
    showToast("Не удалось удалить персонажа", "error");
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <div class="studio-page">
    <header class="studio-header">
      <div class="studio-header-inner">
        <BackButton @click="router.back()" />
        <h1 class="header-title">
          {{ isEditMode ? "Редактирование" : "Новый персонаж" }}
        </h1>
        <span v-if="!isEditMode" class="cost-pill">
          <span>100</span>
          <CurrencyMark :size="13" />
        </span>
        <span v-else class="header-spacer"></span>
      </div>
    </header>

    <div v-if="isFetching" class="loading-box">
      <div class="spinner"></div>
    </div>

    <div v-else class="studio-scroll">
      <div class="studio-body">
        <div class="avatar-row">
          <label class="avatar-picker">
            <img v-if="previewPhoto" :src="previewPhoto" alt="Аватар" />
            <div v-else class="avatar-empty">
              <AppIcon name="image" :size="24" />
              <span>Фото</span>
            </div>
            <span class="avatar-badge">
              <AppIcon name="edit" :size="12" />
            </span>
            <input type="file" accept="image/*" @change="onFileChange" hidden />
          </label>
          <p class="avatar-hint">
            Изображение автоматически оптимизируется до лёгкого размера перед
            отправкой.
          </p>
        </div>

        <div class="form-group">
          <label>Пол персонажа</label>
          <div class="gender-switch">
            <button
              type="button"
              :class="{ active: formData.gender === 'F' }"
              @click="formData.gender = 'F'"
            >
              Девушка
            </button>
            <button
              type="button"
              :class="{ active: formData.gender === 'M' }"
              @click="formData.gender = 'M'"
            >
              Парень
            </button>
          </div>
        </div>

        <div class="form-group">
          <div class="label-row">
            <label>Имя *</label>
            <span class="counter">{{ formData.name.length }}/64</span>
          </div>
          <input
            v-model="formData.name"
            placeholder="Например, Аврора"
            maxlength="64"
          />
        </div>

        <div class="form-group">
          <div class="label-row">
            <label>Короткий слоган на карточке</label>
            <span class="counter">{{ formData.tagline.length }}/160</span>
          </div>
          <input
            v-model="formData.tagline"
            placeholder="Скрытный хакер с крыши Нео-Токио"
            maxlength="160"
          />
        </div>

        <div class="form-group">
          <label>История для профиля (видят пользователи)</label>
          <textarea
            v-model="formData.user_story"
            rows="3"
            placeholder="Предыстория персонажа, атмосфера и завязка..."
          ></textarea>
        </div>

        <div class="form-group">
          <label>
            Системный промпт (характер, стиль речи, правила)
            <span v-if="!isEditMode">*</span>
          </label>
          <textarea
            v-model="formData.system_prompt"
            rows="4"
            placeholder="Ты Аврора. Говоришь дерзко и загадочно, используешь *действия* в звёздочках..."
          ></textarea>
        </div>

        <div class="form-group">
          <label>Приветственное сообщение</label>
          <textarea
            v-model="formData.greeting_message"
            rows="2"
            placeholder="Давно ждала, когда ты выйдешь на связь..."
          ></textarea>
        </div>

        <label class="visibility-card">
          <div class="visibility-info">
            <span class="visibility-title">Опубликовать в общий каталог</span>
            <span class="visibility-hint">
              {{
                formData.is_public
                  ? "Пройдёт модерацию и появится на витрине."
                  : "Персонаж останется приватным и виден только вам."
              }}
            </span>
          </div>
          <span class="checkbox-wrapper">
            <input
              v-model="formData.is_public"
              type="checkbox"
              class="checkbox-input"
            />
            <span class="checkbox-slider"></span>
          </span>
        </label>

        <p v-if="errorMsg" class="error-text">{{ errorMsg }}</p>

        <button
          type="button"
          class="btn-submit"
          :disabled="isLoading"
          @click="submit"
        >
          <template v-if="isLoading">Сохранение...</template>
          <template v-else-if="isEditMode">Сохранить изменения</template>
          <template v-else>
            <span>Создать персонажа · 100</span>
            <CurrencyMark :size="15" />
          </template>
        </button>

        <button
          v-if="isEditMode"
          type="button"
          class="btn-delete"
          :disabled="isDeleting"
          @click="handleDelete"
        >
          <AppIcon name="trash" :size="15" />
          <span>
            {{
              confirmDelete
                ? "Нажмите ещё раз для подтверждения удаления"
                : "Удалить персонажа"
            }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.studio-page {
  position: relative;
  z-index: 1;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.studio-header {
  flex-shrink: 0;
  padding-top: env(safe-area-inset-top);
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border-subtle);
}

.studio-header-inner {
  height: var(--header-height);
  max-width: 720px;
  margin: 0 auto;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-title {
  font-size: 16px;
  font-weight: 800;
}

.header-spacer {
  width: 36px;
}

.cost-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 800;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  padding: 5px 10px;
  border-radius: var(--radius-pill);
}

.studio-scroll {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 18px 16px calc(32px + env(safe-area-inset-bottom));
}

.studio-body {
  max-width: 680px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.avatar-row {
  display: flex;
  align-items: center;
  gap: 14px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 12px;
}

.avatar-picker {
  position: relative;
  width: 82px;
  height: 82px;
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  border: 1.5px dashed var(--accent-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}

.avatar-picker img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 700;
}

.avatar-badge {
  position: absolute;
  right: 5px;
  bottom: 5px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--bg-chrome);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-hint {
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-secondary);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.form-group label {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 700;
}

.counter {
  font-size: 11px;
  color: var(--text-muted);
}

.form-group input,
.form-group textarea {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
  resize: vertical;
  font-family: inherit;
}

.form-group input:focus,
.form-group textarea:focus {
  border-color: var(--accent-primary);
}

.gender-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.gender-switch button {
  padding: 11px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.gender-switch button.active {
  background: var(--accent-gradient);
  border-color: transparent;
  color: var(--text-on-accent);
}

.visibility-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
}

.visibility-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.visibility-title {
  font-size: 14px;
  font-weight: 700;
}

.visibility-hint {
  font-size: 12px;
  line-height: 1.35;
  color: var(--text-secondary);
}

.checkbox-wrapper {
  position: relative;
  width: 48px;
  height: 28px;
  flex-shrink: 0;
}

.checkbox-input {
  opacity: 0;
  width: 0;
  height: 0;
  position: absolute;
}

.checkbox-slider {
  position: absolute;
  inset: 0;
  background: var(--border-strong);
  border-radius: var(--radius-pill);
  transition: background-color 0.2s ease;
}

.checkbox-slider::before {
  content: "";
  position: absolute;
  width: 22px;
  height: 22px;
  left: 3px;
  top: 3px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s ease;
}

.checkbox-input:checked + .checkbox-slider {
  background: var(--accent-primary);
}

.checkbox-input:checked + .checkbox-slider::before {
  transform: translateX(20px);
}

.btn-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  border: none;
  padding: 15px;
  border-radius: var(--radius-lg);
  font-size: 15.5px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px var(--accent-glow);
}

.btn-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-delete {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 13px;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.1);
  color: var(--danger);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.error-text {
  color: var(--danger);
  font-size: 13px;
  text-align: center;
  font-weight: 600;
}

.loading-box {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--border-strong);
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
