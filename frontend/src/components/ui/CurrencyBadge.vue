<script setup lang="ts">
import { computed } from "vue";
import CurrencyMark from "./CurrencyMark.vue";
import { formatAmount } from "@/utils/format";

const props = withDefaults(
  defineProps<{
    amount: number | string;
    interactive?: boolean;
    compact?: boolean;
    size?: "sm" | "md" | "lg";
  }>(),
  {
    interactive: false,
    compact: false,
    size: "md",
  },
);

const emit = defineEmits<{ (e: "click"): void }>();

const GEM_SIZE = { sm: 13, md: 15, lg: 26 } as const;

const variant = computed(() => (props.compact ? "sm" : props.size));
const text = computed(() =>
  typeof props.amount === "number" ? formatAmount(props.amount) : props.amount,
);
</script>

<template>
  <component
    :is="interactive ? 'button' : 'span'"
    :type="interactive ? 'button' : undefined"
    class="amount"
    :class="[`amount-${variant}`, { interactive }]"
    @click="interactive && emit('click')"
  >
    <CurrencyMark :size="GEM_SIZE[variant]" />
    <span :key="text" class="num">{{ text }}</span>
  </component>
</template>

<style scoped>
.amount {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--c-text);
  line-height: 1;
}

.amount-sm,
.amount-md {
  border-radius: var(--r-pill);
  background: var(--c-s2);
  border: 1px solid var(--c-line);
}

.amount-sm {
  height: 26px;
  padding: 0 9px 0 7px;
  font-size: 12px;
  gap: 5px;
}

.amount-md {
  height: 36px;
  padding: 0 13px 0 10px;
  font-size: 14px;
}

.amount-lg {
  font-family: var(--font-display);
  font-size: 38px;
  font-weight: 600;
  letter-spacing: -0.02em;
  gap: 10px;
}

.interactive {
  cursor: pointer;
  transition: transform var(--t-fast) var(--ease-out);
}
.interactive:active {
  transform: scale(0.95);
}

.num {
  display: inline-block;
  animation: num-in 0.4s var(--ease-spring);
}

@keyframes num-in {
  from {
    opacity: 0.2;
    transform: translate3d(0, 5px, 0);
  }
}
</style>
