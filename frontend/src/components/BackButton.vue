<script setup lang="ts">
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
    <i-local-arrow-left class="back-icon" />
  </button>
</template>

<style scoped>
.back-btn {
  pointer-events: auto;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
  background: var(--bg-chrome);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.12s ease;
}

.back-btn:active {
  transform: scale(0.92);
}

.back-icon {
  width: 22px;
  height: 22px;
  fill: currentColor;
}
</style>
