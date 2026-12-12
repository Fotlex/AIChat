<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import DefaultLayout from "@/layouts/DefaultLayout.vue";
import BlankLayout from "@/layouts/BlankLayout.vue";
import { useToast } from "@/composables/useToast";

const route = useRoute();
const { toasts } = useToast();

const layouts = {
  DefaultLayout,
  BlankLayout,
};

const layoutComponent = computed(() => {
  const layoutName = route.meta.layout as keyof typeof layouts | undefined;
  return layoutName && layouts[layoutName] ? layouts[layoutName] : BlankLayout;
});
</script>

<template>
  <component :is="layoutComponent"></component>

  <teleport to="body">
    <div class="toast-container">
      <transition-group name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="['toast-item', toast.type]"
        >
          {{ toast.message }}
        </div>
      </transition-group>
    </div>
  </teleport>
</template>

<style>
.toast-container {
  position: fixed;
  top: calc(62px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
  width: 90%;
  max-width: 340px;
}

.toast-item {
  padding: 11px 15px;
  border-radius: var(--radius-md);
  font-size: 13.5px;
  font-weight: 700;
  text-align: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  will-change: opacity, transform;
}

.toast-item.success {
  background-color: #16a34a;
  color: #ffffff;
}

.toast-item.error {
  background-color: #dc2626;
  color: #ffffff;
}

.toast-item.info {
  background-color: var(--bg-elevated-2);
  color: var(--text-primary);
  border: 1px solid var(--border-strong);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.95);
}
.toast-leave-to {
  opacity: 0;
  transform: translateY(-5px) scale(0.95);
}
</style>
