<script setup lang="ts">
import type { LlmModel } from "@/types";
import BaseSheet from "@/components/ui/BaseSheet.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import { formatAmount } from "@/utils/format";

const props = defineProps<{
  open: boolean;
  models: LlmModel[];
  selectedId: number | null | undefined;
  balance: number;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "select", id: number): void;
}>();

const replies = (m: LlmModel) =>
  m.cost_per_request > 0
    ? Math.floor(props.balance / m.cost_per_request)
    : null;
</script>

<template>
  <BaseSheet
    :open="open"
    title="Модель"
    subtitle="Влияет на стиль и глубину ответов. Действует со следующей реплики."
    @close="emit('close')"
  >
    <div v-if="models.length === 0" class="loading">
      <div class="spinner"></div>
    </div>

    <div v-else class="list" role="radiogroup">
      <button
        v-for="m in models"
        :key="m.id"
        type="button"
        role="radio"
        class="model"
        :class="{ 'is-active': selectedId === m.id }"
        :aria-checked="selectedId === m.id"
        @click="emit('select', m.id)"
      >
        <span class="radio" aria-hidden="true"></span>
        <span class="info">
          <span class="name">{{ m.name }}</span>
          <span v-if="m.description" class="desc">{{ m.description }}</span>
          <span v-if="replies(m) !== null" class="reach">
            {{
              replies(m) === 0
                ? "Баланса не хватает на ответ"
                : `Хватит на ≈ ${formatAmount(replies(m)!)} ответов`
            }}
          </span>
        </span>
        <span class="price">
          {{ m.cost_per_request }}
          <CurrencyMark :size="13" />
        </span>
      </button>
    </div>
  </BaseSheet>
</template>

<style scoped>
.loading {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.model {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border-radius: var(--r-md);
  background: var(--c-s2);
  border: 1px solid transparent;
  text-align: left;
  transition:
    border-color var(--t-base),
    background-color var(--t-base);
}

.model.is-active {
  border-color: var(--c-accent-line);
  background: var(--c-accent-soft);
}

.radio {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid var(--c-line-strong);
  transition:
    border-color var(--t-base),
    border-width var(--t-base);
}

.model.is-active .radio {
  border-color: var(--c-accent);
  border-width: 6px;
}

.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.name {
  font-size: 15px;
  font-weight: 700;
}

.desc {
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--c-text-2);
}

.reach {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-text-3);
}

.price {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--r-pill);
  background: var(--c-s1);
  border: 1px solid var(--c-line);
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
</style>
