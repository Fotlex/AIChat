<script setup lang="ts">
import type { Tariff } from "@/types";

defineProps<{
  tariff: Tariff;
  isPopular?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", tariff: Tariff): void;
}>();
</script>

<template>
  <button class="tariff-card" @click="emit('select', tariff)">
    <span v-if="tariff.discount_percent" class="discount-badge">
      -{{ tariff.discount_percent }}%
    </span>
    <span v-if="isPopular" class="popular-badge">Выгодно</span>

    <div class="tariff-card__content">
      <div class="tariff-card__image-wrapper">
        <img
          :src="tariff.photo || '/default-crystal.png'"
          :alt="tariff.name"
          class="tariff-card__image"
          loading="lazy"
        />
      </div>

      <div class="tariff-card__reward">
        <span class="tariff-card__amount">{{ tariff.reward }}</span>
        <span class="tariff-card__currency">💎</span>
      </div>
    </div>

    <div class="tariff-card__footer">
      <span v-if="tariff.original_cost" class="tariff-card__old-price">
        {{ tariff.original_cost }} {{ tariff.currency === "XTR" ? "⭐" : "₽" }}
      </span>
      <span class="tariff-card__price">
        {{ tariff.cost }} {{ tariff.currency === "XTR" ? "⭐" : "₽" }}
      </span>
      <span class="tariff-card__arrow">→</span>
    </div>
  </button>
</template>

<style scoped>
.tariff-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  text-align: center;
  cursor: pointer;
  font-family: inherit;
  transition:
    transform 0.15s ease,
    border-color 0.2s ease;
}

.tariff-card:active {
  transform: scale(0.97);
}

.discount-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: linear-gradient(135deg, #ef4444, #ec4899);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  z-index: 2;
}

.popular-badge {
  position: absolute;
  top: 16px;
  right: -32px;
  transform: rotate(45deg);
  background: var(--accent-gradient);
  color: white;
  padding: 4px 0;
  width: 120px;
  text-align: center;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  z-index: 2;
}

.tariff-card__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.tariff-card__image-wrapper {
  width: 60px;
  height: 60px;
}

.tariff-card__image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
}

.tariff-card__reward {
  line-height: 1.1;
}

.tariff-card__amount {
  font-size: 28px;
  font-weight: 800;
}

.tariff-card__currency {
  font-size: 14px;
  color: var(--crystal);
  margin-left: 4px;
}

.tariff-card__footer {
  margin-top: 16px;
  display: flex;
  align-items: baseline;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  width: 100%;
}

.tariff-card__old-price {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  text-decoration: line-through;
}

.tariff-card__price {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
}

.tariff-card__arrow {
  font-size: 16px;
  font-weight: 700;
  color: var(--accent-primary);
}
</style>
