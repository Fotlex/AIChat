<script setup lang="ts">
import { useTelegram } from "@/composables/useTelegram";
import AppIcon from "@/components/ui/AppIcon.vue";

withDefaults(defineProps<{ glass?: boolean; force?: boolean }>(), {
  glass: false,
  force: false,
});

const emit = defineEmits<{ (e: "click"): void }>();

const { isTelegramMiniApp } = useTelegram();
</script>

<template>
  <button
    v-if="force || !isTelegramMiniApp"
    type="button"
    class="icon-btn"
    :class="{ glass }"
    aria-label="Назад"
    @click="emit('click')"
  >
    <AppIcon name="back" :size="20" />
  </button>
</template>
