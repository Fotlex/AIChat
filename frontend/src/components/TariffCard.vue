<script setup lang="ts">
import type { Tariff } from "@/types";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";
import AppIcon from "@/components/ui/AppIcon.vue";

defineProps<{
  tariff: Tariff;
  featured?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", tariff: Tariff): void;
}>();
</script>

<template>
  <button
    type="button"
    class="tier-card"
    :class="{ featured }"
    @click="emit('select', tariff)"
  >
    <div class="tier-main">
      <div class="tier-art">
        <img
          v-if="tariff.photo"
          :src="tariff.photo"
          :alt="tariff.name"
          class="tier-img"
          loading="lazy"
        />
        <div v-else class="tier-emblem">
          <CurrencyMark :size="featured ? 28 : 22" />
        </div>
      </div>

      <div class="tier-info">
        <div class="tier-badges">
          <span v-if="featured" class="tag-featured">
            <AppIcon name="sparkles" :size="11" />
            <span>Лучший выбор</span>
          </span>
          <span v-if="tariff.discount_percent" class="tag-discount">
            -{{ tariff.discount_percent }}%
          </span>
        </div>

        <div class="tier-reward">
          <span class="amount">+{{ tariff.reward }}</span>
          <CurrencyMark :size="featured ? 20 : 17" />
        </div>

        <div class="tier-name">{{ tariff.name }}</div>
      </div>
    </div>

    <div class="tier-price-cta">
      <span v-if="tariff.original_cost" class="old-price">
        {{ tariff.original_cost }} {{ tariff.currency === "XTR" ? "★" : "₽" }}
      </span>
      <span class="price-pill">
        {{ tariff.cost }} {{ tariff.currency === "XTR" ? "Stars" : "₽" }}
      </span>
    </div>
  </button>
</template>

<style scoped>
.tier-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  box-shadow: var(--shadow-card);
  transition:
    border-color 0.15s ease,
    transform 0.12s ease;
}

.tier-card:hover {
  border-color: var(--border-strong);
}

.tier-card:active {
  transform: scale(0.985);
}

.tier-card.featured {
  flex-direction: row;
  align-items: center;
  border-color: var(--accent-primary);
  background:
    linear-gradient(125deg, var(--accent-soft) 0%, transparent 65%),
    var(--bg-elevated);
  padding: 16px;
}

.tier-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.tier-art {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-md);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.featured .tier-art {
  width: 60px;
  height: 60px;
}

.tier-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tier-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tier-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tag-featured {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.tag-discount {
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background: rgba(34, 197, 94, 0.16);
  color: var(--success);
  font-size: 10px;
  font-weight: 800;
}

.tier-reward {
  display: flex;
  align-items: center;
  gap: 5px;
  line-height: 1.1;
}

.amount {
  font-size: 22px;
  font-weight: 900;
  letter-spacing: -0.4px;
}

.featured .amount {
  font-size: 25px;
}

.tier-name {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tier-price-cta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.featured .tier-price-cta {
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.old-price {
  font-size: 12px;
  color: var(--text-muted);
  text-decoration: line-through;
}

.price-pill {
  padding: 8px 14px;
  border-radius: var(--radius-md);
  background: var(--bg-surface-hover);
  border: 1px solid var(--border-strong);
  font-size: 14px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
}

.featured .price-pill {
  background: var(--accent-gradient);
  border-color: transparent;
  color: var(--text-on-accent);
  box-shadow: 0 4px 14px var(--accent-glow);
}
</style>
