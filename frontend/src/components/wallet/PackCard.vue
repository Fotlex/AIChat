<script setup lang="ts">
import { computed } from "vue";
import type { Tariff } from "@/types";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import { formatAmount } from "@/utils/format";

const props = defineProps<{
  tariff: Tariff;
  /** 1..3 — gem stack height */
  tier: number;
  best: boolean;
  gain: number | null;
  busy: boolean;
  disabled: boolean;
}>();

const emit = defineEmits<{ (e: "buy", t: Tariff): void }>();

const symbol = computed(() => (props.tariff.currency === "XTR" ? "★" : "₽"));
</script>

<template>
  <button
    type="button"
    class="pack"
    :class="{ best }"
    :disabled="disabled"
    :aria-busy="busy"
    @click="emit('buy', tariff)"
  >
    <span class="art" aria-hidden="true">
      <span class="stack">
        <CurrencyMark v-for="n in tier" :key="n" :size="28" />
      </span>
    </span>

    <span class="info">
      <span v-if="best" class="flag">Выгоднее всего</span>
      <span class="amount display">{{ formatAmount(tariff.reward) }}</span>
      <span class="meta">
        {{ tariff.name }}
        <span v-if="gain" class="gain">+{{ gain }}% выгоды</span>
      </span>
    </span>

    <span class="cut" aria-hidden="true"></span>

    <span class="price">
      <s v-if="tariff.original_cost" class="old">
        {{ formatAmount(tariff.original_cost) }} {{ symbol }}
      </s>
      <span class="cost">
        <span v-if="busy" class="spinner"></span>
        <template v-else>{{ formatAmount(tariff.cost) }} {{ symbol }}</template>
      </span>
    </span>
  </button>
</template>

<style scoped>
.pack {
  position: relative;
  width: 100%;
  min-height: 92px;
  display: flex;
  align-items: stretch;
  border-radius: var(--r-lg);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  overflow: hidden;
  text-align: left;
  transition:
    transform var(--t-fast) var(--ease-out),
    border-color var(--t-base);
}

.pack:active {
  transform: scale(0.98);
}

.pack:disabled {
  opacity: 0.6;
}

.pack.best {
  border-color: var(--c-accent-line);
  background:
    linear-gradient(100deg, var(--c-accent-soft) 0%, transparent 62%),
    var(--c-s1);
}

.art {
  width: 78px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stack {
  display: flex;
  align-items: center;
}

.stack :deep(.gem:not(:first-child)) {
  margin-left: -17px;
}

.stack :deep(.gem:nth-child(2)) {
  transform: translate3d(0, -6px, 0);
}

.info {
  flex: 1;
  min-width: 0;
  padding: 14px 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.flag {
  align-self: flex-start;
  height: 20px;
  padding: 0 8px;
  margin-bottom: 2px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--r-pill);
  background: var(--c-accent);
  color: var(--c-accent-ink);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.amount {
  font-size: 28px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.meta {
  font-size: 12.5px;
  color: var(--c-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gain {
  color: var(--c-success);
  font-weight: 700;
}

.cut {
  position: relative;
  width: 0;
  margin: 0 6px;
  border-left: 1.5px dashed var(--c-line-strong);
}

.cut::before,
.cut::after {
  content: "";
  position: absolute;
  left: -9px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--c-bg);
  border: 1px solid var(--c-line);
}

.cut::before {
  top: -9px;
}

.cut::after {
  bottom: -9px;
}

.price {
  width: 112px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 10px;
}

.old {
  font-size: 11.5px;
  color: var(--c-text-3);
}

.cost {
  min-width: 84px;
  height: 38px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-pill);
  background: var(--c-s2);
  border: 1px solid var(--c-line);
  font-size: 14px;
  font-weight: 800;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.best .cost {
  background: var(--c-accent);
  border-color: transparent;
  color: var(--c-accent-ink);
}

.cost .spinner {
  width: 18px;
  height: 18px;
  border-width: 2px;
  border-color: currentColor;
  border-top-color: transparent;
}

@media (max-width: 360px) {
  .art {
    width: 62px;
  }
  .price {
    width: 98px;
  }
  .amount {
    font-size: 24px;
  }
}
</style>
