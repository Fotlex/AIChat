<script setup lang="ts">
import { onMounted } from "vue";
import { useUserStore } from "@/store/user";
import { useRouter } from "vue-router";

defineProps<{ title: string }>();

const userStore = useUserStore();
const router = useRouter();

onMounted(() => {
  if (!userStore.currentUser) {
    userStore.fetchUser();
  }
});
</script>

<template>
  <header class="top-nav">
    <div class="top-nav-inner">
      <div class="brand-title">
        <span class="brand-dot"></span>
        <h1 class="page-title">{{ title }}</h1>
      </div>

      <div class="header-right">
        <button
          v-if="userStore.canClaimBonus"
          class="daily-bonus-btn"
          @click="userStore.claimDailyBonus"
          aria-label="Забрать ежедневный бонус"
        >
          🎁
        </button>

        <button class="user-balance" @click="router.push('/store')">
          <i-local-crystal class="balance-icon" />
          <span>{{ userStore.balance }}</span>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.top-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: var(--bg-chrome);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-subtle);
  z-index: 100;
  padding-top: env(safe-area-inset-top);
}
.top-nav-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 54px;
  padding: 0 16px;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
}
.brand-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.brand-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-gradient);
  box-shadow: 0 0 10px var(--accent-glow);
}
.page-title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.3px;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.daily-bonus-btn {
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  font-size: 18px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.user-balance {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
.balance-icon {
  width: 16px;
  height: 16px;
  color: var(--crystal);
}
</style>
