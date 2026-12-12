<script setup lang="ts">
import CurrencyMark from "./CurrencyMark.vue";

withDefaults(
  defineProps<{
    amount: number | string;
    interactive?: boolean;
    compact?: boolean;
  }>(),
  {
    interactive: false,
    compact: false,
  },
);

const emit = defineEmits<{
  (e: "click"): void;
}>();
</script>

<template>
  <component
    :is="interactive ? 'button' : 'div'"
    :type="interactive ? 'button' : undefined"
    class="currency-badge"
    :class="{ interactive, compact }"
    @click="interactive && emit('click')"
  >
    <CurrencyMark :size="compact ? 14 : 16" />
    <span class="amount">{{ amount }}</span>
  </component>
</template>

<style scoped>
.currency-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
}

.currency-badge.compact {
  padding: 4px 8px;
  font-size: 12px;
  gap: 4px;
}

.currency-badge.interactive {
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.12s ease;
}

.currency-badge.interactive:hover {
  background: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.currency-badge.interactive:active {
  transform: scale(0.96);
}
</style>
