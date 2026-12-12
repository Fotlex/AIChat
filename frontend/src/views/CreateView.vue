<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { createCharacterApi } from "@/api/charactersApi";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { useToast } from "@/composables/useToast";
import BackButton from "@/components/BackButton.vue";
import type { CharacterGender } from "@/types";

const router = useRouter();
const userStore = useUserStore();
const charStore = useCharactersStore();
const { showToast } = useToast();

const formData = ref({
  name: "",
  gender: "F" as CharacterGender,
  tagline: "",
  system_prompt: "",
  greeting_message: "",
  avatar: null as string | null,
  is_public: false,
});

const isLoading = ref(false);
const errorMsg = ref("");

const onFileChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    formData.value.avatar = ev.target?.result as string;
  };
  reader.readAsDataURL(file);
};

const submit = async () => {
  if (!formData.value.name.trim() || !formData.value.system_prompt.trim()) {
    errorMsg.value = "Имя и системный промпт обязательны";
    return;
  }

  isLoading.value = true;
  errorMsg.value = "";
  try {
    const res = await createCharacterApi(formData.value);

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
  } catch (e: any) {
    errorMsg.value = e.response?.data?.error || "Ошибка создания";
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <div class="create-page">
    <div class="cosmic-backdrop" aria-hidden="true"></div>

    <header class="create-header">
      <BackButton @click="router.back()" />
      <h1 class="header-title">Новый персонаж</h1>
      <span class="cost-pill">100 💎</span>
    </header>

    <div class="create-scroll">
      <div class="avatar-upload">
        <label class="avatar-circle">
          <img v-if="formData.avatar" :src="formData.avatar" alt="Аватар" />
          <span v-else>+ Фото</span>
          <input type="file" accept="image/*" @change="onFileChange" hidden />
        </label>
      </div>

      <div class="form-group">
        <label>Пол персонажа</label>
        <div class="gender-switch">
          <button
            type="button"
            :class="{ active: formData.gender === 'F' }"
            @click="formData.gender = 'F'"
          >
            ♀ Девушка
          </button>
          <button
            type="button"
            :class="{ active: formData.gender === 'M' }"
            @click="formData.gender = 'M'"
          >
            ♂ Парень
          </button>
        </div>
      </div>

      <div class="form-group">
        <label>Имя персонажа *</label>
        <input
          v-model="formData.name"
          placeholder="Например, Аврора"
          maxlength="64"
        />
      </div>

      <div class="form-group">
        <label>Краткое описание</label>
        <input
          v-model="formData.tagline"
          placeholder="Скрытный хакер с крыши Нео-Токио"
          maxlength="160"
        />
      </div>

      <div class="form-group">
        <label>Системный промпт (характер и стиль речи) *</label>
        <textarea
          v-model="formData.system_prompt"
          rows="4"
          placeholder="Ты Аврора. Говоришь дерзко и загадочно..."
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
                ? "Уйдёт на модерацию. Пока не одобрен — виден только вам."
                : "Останется приватным, доступным только вам."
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

      <button class="btn-submit" @click="submit" :disabled="isLoading">
        {{ isLoading ? "Создание..." : "Создать персонажа (100 💎)" }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  position: relative;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.create-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: calc(var(--header-height) + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 16px 0;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-chrome);
}

.header-title {
  font-size: 17px;
  font-weight: 800;
}

.cost-pill {
  font-size: 13px;
  font-weight: 700;
  color: var(--crystal);
  background: rgba(129, 178, 255, 0.12);
  padding: 5px 10px;
  border-radius: var(--radius-pill);
}

.create-scroll {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  padding: 20px 16px calc(28px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.avatar-upload {
  display: flex;
  justify-content: center;
}

.avatar-circle {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: var(--bg-surface);
  border: 2px dashed var(--accent-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  overflow: hidden;
}
.avatar-circle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.form-group label {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 700;
}
.form-group input,
.form-group textarea {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-size: 16px;
  outline: none;
  resize: none;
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
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
.gender-switch button.active {
  background: var(--accent-gradient);
  border-color: transparent;
  color: #fff;
}

.visibility-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-radius: var(--radius-md);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
}
.visibility-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  background: rgba(255, 255, 255, 0.2);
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
  background: var(--accent-gradient);
  color: #fff;
  border: none;
  padding: 15px;
  border-radius: var(--radius-lg);
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px var(--accent-glow);
}
.btn-submit:disabled {
  opacity: 0.6;
}

.error-text {
  color: var(--danger);
  font-size: 13px;
  text-align: center;
}
</style>
