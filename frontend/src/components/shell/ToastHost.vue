<script setup lang="ts">
import { useToast } from "@/composables/useToast";
import AppIcon from "@/components/ui/AppIcon.vue";

const { toasts } = useToast();

const ICON = { success: "check", error: "x-circle", info: "info" } as const;
</script>

<template>
  <teleport to="body">
    <div class="toasts" aria-live="polite">
      <transition-group name="toast">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
          <AppIcon :name="ICON[t.type]" :size="16" :stroke="2.2" />
          <span>{{ t.message }}</span>
        </div>
      </transition-group>
    </div>
  </teleport>
</template>

<style scoped>
.toasts {
  position: fixed;
  z-index: var(--z-toast);
  top: calc(var(--safe-top) + 10px);
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  max-width: 100%;
  padding: 11px 16px;
  border-radius: var(--r-pill);
  background: var(--c-text);
  color: var(--c-bg);
  font-size: 13.5px;
  font-weight: 700;
  box-shadow: var(--shadow-2);
}

.toast.success svg {
  color: var(--c-success);
}
.toast.error svg {
  color: var(--c-danger);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--t-base) ease,
    transform var(--t-base) var(--ease-out);
}
.toast-enter-from {
  opacity: 0;
  transform: translate3d(0, -12px, 0) scale(0.96);
}
.toast-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
</style>
