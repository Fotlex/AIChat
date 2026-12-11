<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { createCharacterApi } from "@/api/charactersApi";
import { useUserStore } from "@/store/user";
import { useCharactersStore } from "@/store/characters";
import { useToast } from "@/composables/useToast";

const router = useRouter();
const userStore = useUserStore();
const charStore = useCharactersStore();
const { showToast } = useToast();

const formData = ref({
  name: "",
  tagline: "",
  system_prompt: "",
  greeting_message: "",
  avatar: "" as string | null,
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
        ? "Персонаж отправлен на модерацию! Пока он доступен только вам."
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
  <div class="create-container">
    <div class="avatar-upload">
      <label class="avatar-circle">
        <img v-if="formData.avatar" :src="formData.avatar" />
        <span v-else>+ Фото</span>
        <input type="file" accept="image/*" @change="onFileChange" hidden />
      </label>
    </div>

    <div class="form-group">
      <label>Имя персонажа *</label>
      <input v-model="formData.name" placeholder="Джон Уик" />
    </div>

    <div class="form-group">
      <label>Краткое описание (Tagline)</label>
      <input
        v-model="formData.tagline"
        placeholder="Мужчина, который любит собак"
      />
    </div>

    <div class="form-group">
      <label>Системный промпт (Инструкция для ИИ) *</label>
      <textarea
        v-model="formData.system_prompt"
        rows="4"
        placeholder="Ты Джон Уик. Говори коротко..."
      ></textarea>
    </div>

    <div class="form-group">
      <label>Приветственное сообщение</label>
      <textarea
        v-model="formData.greeting_message"
        rows="2"
        placeholder="Давно не виделись..."
      ></textarea>
    </div>

    <label class="visibility-card">
      <div class="visibility-info">
        <span class="visibility-title">Сделать персонажа публичным</span>
        <span class="visibility-hint">
          {{
            formData.is_public
              ? "Персонаж отправится на модерацию. Пока его не примут, он виден только вам."
              : "Персонаж останется приватным и будет доступен только вам."
          }}
        </span>
      </div>
      <span class="checkbox-wrapper">
        <input v-model="formData.is_public" type="checkbox" class="checkbox-input" />
        <span class="checkbox-slider"></span>
      </span>
    </label>

    <p v-if="errorMsg" class="error-text">{{ errorMsg }}</p>

    <button class="btn-submit" @click="submit" :disabled="isLoading">
      {{ isLoading ? "Создание..." : "Создать персонажа (100 💎)" }}
    </button>
  </div>
</template>

<style scoped>
.create-container {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 30px;
}
.avatar-upload {
  display: flex;
  justify-content: center;
}
.avatar-circle {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 2px dashed rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8e8e93;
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
  gap: 8px;
}
.form-group label {
  font-size: 13px;
  color: #8e8e93;
  font-weight: 600;
}
.form-group input,
.form-group textarea {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 14px;
  border-radius: 12px;
  color: white;
  font-size: 15px;
  outline: none;
  resize: none;
}
.visibility-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
}
.visibility-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.visibility-title {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}
.visibility-hint {
  font-size: 12px;
  line-height: 1.4;
  color: #a1a1aa;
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
  border-radius: 999px;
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
  background: #7b61ff;
}
.checkbox-input:checked + .checkbox-slider::before {
  transform: translateX(20px);
}
.btn-submit {
  background: linear-gradient(135deg, #7b61ff, #6366f1);
  color: white;
  border: none;
  padding: 16px;
  border-radius: 16px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
}
.btn-submit:disabled {
  opacity: 0.7;
}
.error-text {
  color: #ff4d4d;
  font-size: 14px;
  text-align: center;
}
</style>