<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import RewardsHub from "./RewardsHub.vue";

defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <teleport to="body">
    <transition name="sheet">
      <div
        v-if="open"
        class="modal-backdrop"
        @click.self="emit('close')"
        role="dialog"
        aria-modal="true"
        aria-label="Награды и промокоды"
      >
        <div class="modal-sheet">
          <div class="sheet-head">
            <h2>Бонусы и промокоды</h2>
            <button
              type="button"
              class="close-btn"
              aria-label="Закрыть"
              @click="emit('close')"
            >
              <AppIcon name="close" :size="18" />
            </button>
          </div>
          <RewardsHub compact @redeemed="emit('close')" />
        </div>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 500;
  background: var(--bg-overlay);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 12px;
}

@media (min-width: 640px) {
  .modal-backdrop {
    align-items: center;
  }
}

.modal-sheet {
  width: 100%;
  max-width: 440px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xl);
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom));
  box-shadow: var(--shadow-sheet);
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.sheet-head h2 {
  font-size: 16px;
  font-weight: 800;
  color: var(--text-primary);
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

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}
.sheet-enter-active .modal-sheet,
.sheet-leave-active .modal-sheet {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .modal-sheet,
.sheet-leave-to .modal-sheet {
  transform: translateY(24px);
}
</style>
