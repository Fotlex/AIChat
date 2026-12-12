<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";

const emit = defineEmits<{
  (e: "click"): void;
}>();
</script>

<template>
  <button
    type="button"
    class="back-btn"
    aria-label="Назад"
    @click="emit('click')"
  >
    <AppIcon name="back" :size="20" />
  </button>
</template>

<style scoped>
.back-btn {
  pointer-events: auto;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-strong);
  background: var(--bg-chrome);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    transform 0.12s ease;
}

.back-btn:hover {
  background: var(--bg-elevated-2);
}

.back-btn:active {
  transform: scale(0.92);
}
</style>
