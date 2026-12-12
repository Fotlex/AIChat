<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  DOCK_ITEMS,
  TAB_RESELECT_EVENT,
  type DockItem,
} from "@/router/navigation";
import { useTelegram } from "@/composables/useTelegram";
import { useUserStore } from "@/store/user";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const { haptic } = useTelegram();

const activeIndex = computed(() =>
  DOCK_ITEMS.findIndex(
    (item) => item.kind === "link" && item.routeName === route.name,
  ),
);

function onTap(item: DockItem) {
  if (item.kind === "action") {
    haptic("medium");
    router.push(item.to);
    return;
  }
  if (route.name === item.routeName) {
    window.dispatchEvent(
      new CustomEvent(TAB_RESELECT_EVENT, { detail: item.routeName }),
    );
    return;
  }
  haptic("select");
  router.push(item.to);
}
</script>

<template>
  <nav
    class="dock"
    aria-label="Основная навигация"
    :style="{ '--i': Math.max(activeIndex, 0) }"
  >
    <div class="dock-inner">
      <span v-show="activeIndex >= 0" class="lens" aria-hidden="true"></span>

      <button
        v-for="(item, i) in DOCK_ITEMS"
        :key="item.to"
        type="button"
        class="dock-item"
        :class="{
          'is-active': i === activeIndex,
          'is-action': item.kind === 'action',
        }"
        :aria-label="item.label"
        :aria-current="i === activeIndex ? 'page' : undefined"
        @click="onTap(item)"
      >
        <span v-if="item.kind === 'action'" class="orb">
          <AppIcon :name="item.icon" :size="21" :stroke="2" />
        </span>

        <template v-else>
          <span class="ico">
            <AppIcon :name="item.icon" :size="21" />
            <span
              v-if="item.routeName === 'wallet' && userStore.canClaimBonus"
              class="dot"
              aria-hidden="true"
            ></span>
          </span>
          <span class="label">{{ item.label }}</span>
        </template>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.dock {
  position: absolute;
  z-index: var(--z-dock);
  left: 0;
  right: 0;
  bottom: calc(10px + var(--safe-bottom));
  display: flex;
  justify-content: center;
  padding: 0 12px;
  pointer-events: none;
}

.dock-inner {
  pointer-events: auto;
  position: relative;
  width: 100%;
  max-width: 420px;
  height: var(--dock-h);
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  padding: 6px;
  border-radius: var(--r-pill);
  background: var(--c-chrome);
  border: 1px solid var(--c-line-strong);
  box-shadow: var(--shadow-2);
}

.lens {
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 6px;
  width: calc((100% - 12px) / 5);
  border-radius: var(--r-pill);
  background: var(--c-s3);
  transform: translate3d(calc(var(--i) * 100%), 0, 0);
  transition: transform var(--t-slow) var(--ease-spring);
  will-change: transform;
}

.dock-item {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--c-text-3);
  transition: color var(--t-base);
}

.dock-item.is-active {
  color: var(--c-text);
}

.ico {
  position: relative;
  display: flex;
}

.dot {
  position: absolute;
  top: -1px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-accent);
  box-shadow: 0 0 0 2px var(--c-chrome);
}

.label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.orb {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent);
  color: var(--c-accent-ink);
  transition: transform var(--t-fast) var(--ease-out);
}

.dock-item:active .orb {
  transform: scale(0.9) rotate(-10deg);
}

@media (min-width: 900px) {
  .dock {
    top: 16px;
    bottom: 16px;
    left: 16px;
    right: auto;
    width: var(--rail-w);
    padding: 0;
    align-items: center;
  }

  .dock-inner {
    height: auto;
    max-width: none;
    grid-template-columns: 1fr;
    grid-template-rows: repeat(5, 68px);
    border-radius: 28px;
  }

  .lens {
    left: 6px;
    right: 6px;
    top: 6px;
    bottom: auto;
    width: auto;
    height: 68px;
    border-radius: 22px;
    transform: translate3d(0, calc(var(--i) * 100%), 0);
  }

  .dock-item:hover:not(.is-active):not(.is-action) {
    color: var(--c-text-2);
  }
}
</style>
