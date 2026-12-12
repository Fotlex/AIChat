<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store/user";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const title = computed(() => route.meta.title ?? "AIChat");

const toWallet = () => router.push({ name: "wallet" });
</script>

<template>
  <header class="app-header">
    <h1 class="title display">{{ title }}</h1>

    <div class="actions">
      <button
        v-if="userStore.canClaimBonus"
        type="button"
        class="gift icon-btn"
        aria-label="Забрать ежедневную награду"
        @click="toWallet"
      >
        <AppIcon name="gift" :size="18" />
        <span class="ping" aria-hidden="true"></span>
      </button>

      <CurrencyBadge
        :amount="userStore.balance"
        interactive
        @click="toWallet"
      />
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: relative;
  z-index: var(--z-header);
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  padding: calc(var(--safe-top) + 12px) 16px 8px;
}

.title {
  font-size: 30px;
  line-height: 1.05;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.gift {
  position: relative;
  color: var(--c-accent);
  width: 36px;
  height: 36px;
}

.ping {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--c-accent);
  box-shadow: 0 0 0 2px var(--c-s2);
}
</style>
