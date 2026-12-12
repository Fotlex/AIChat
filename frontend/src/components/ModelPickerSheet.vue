<script setup lang="ts">
import type { LlmModel } from "@/types";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

defineProps<{
  open: boolean;
  models: LlmModel[];
  selectedId: number | null | undefined;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "select", id: number): void;
}>();
</script>

<template>
  <teleport to="body">
    <transition name="sheet">
      <div
        v-if="open"
        class="picker-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Выбор модели ИИ"
        @click.self="emit('close')"
      >
        <div class="picker-sheet">
          <div class="sheet-head">
            <div>
              <h2>Модель диалога</h2>
              <p class="sheet-sub">
                Переключение действует со следующего сообщения
              </p>
            </div>
            <button
              type="button"
              class="close-btn"
              aria-label="Закрыть"
              @click="emit('close')"
            >
              <AppIcon name="close" :size="18" />
            </button>
          </div>

          <div v-if="models.length === 0" class="empty-models">
            Загрузка доступных моделей...
          </div>

          <div v-else class="models-list">
            <button
              v-for="model in models"
              :key="model.id"
              type="button"
              class="model-card"
              :class="{ active: selectedId === model.id }"
              @click="emit('select', model.id)"
            >
              <div class="model-left">
                <div class="model-ico-box">
                  <AppIcon name="cpu" :size="17" />
                </div>
                <div class="model-meta">
                  <span class="model-title">{{ model.name }}</span>
                  <span v-if="model.description" class="model-desc">
                    {{ model.description }}
                  </span>
                </div>
              </div>

              <div class="model-right">
                <span class="price-chip">
                  <span>{{ model.cost_per_request }}</span>
                  <CurrencyMark :size="12" />
                </span>
                <span v-if="selectedId === model.id" class="check-dot">
                  <AppIcon name="check" :size="14" />
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 600;
  background: var(--bg-overlay);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 12px;
}

@media (min-width: 640px) {
  .picker-backdrop {
    align-items: center;
  }
}

.picker-sheet {
  width: 100%;
  max-width: 440px;
  max-height: 75vh;
  overflow-y: auto;
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xl);
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom));
  box-shadow: var(--shadow-sheet);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.sheet-head h2 {
  font-size: 16px;
  font-weight: 800;
  color: var(--text-primary);
}

.sheet-sub {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.models-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.model-card {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.model-card.active {
  border-color: var(--accent-primary);
  background: var(--accent-soft);
}

.model-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.model-ico-box {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-primary);
  flex-shrink: 0;
}

.model-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.model-title {
  font-size: 14px;
  font-weight: 700;
}

.model-desc {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.model-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.price-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--radius-pill);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  font-weight: 800;
}

.check-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-models {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}
.sheet-enter-active .picker-sheet,
.sheet-leave-active .picker-sheet {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .picker-sheet,
.sheet-leave-to .picker-sheet {
  transform: translateY(24px);
}
</style>
