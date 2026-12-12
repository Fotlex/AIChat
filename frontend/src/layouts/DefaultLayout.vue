<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { navLinks } from "@/router/navigation";
import { useUserStore } from "@/store/user";
import { usePreferencesStore } from "@/store/preferences";
import AppIcon from "@/components/ui/AppIcon.vue";
import CurrencyBadge from "@/components/ui/CurrencyBadge.vue";
import CurrencyMark from "@/components/ui/CurrencyMark.vue";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const prefs = usePreferencesStore();

const pageTitle = computed(() => (route.meta.title as string) || "AIChat");

onMounted(() => {
  if (!userStore.currentUser) {
    userStore.fetchUser();
  }
});
</script>

<template>
  <div class="app-shell">
    <div class="atelier-backdrop" aria-hidden="true"></div>

    <!-- Desktop Navigation Rail (>= 840px) -->
    <aside class="desktop-rail" aria-label="Боковая навигация">
      <div class="rail-brand" @click="router.push('/')">
        <div class="brand-emblem">
          <CurrencyMark :size="20" />
        </div>
        <span class="brand-wordmark">AIChat</span>
      </div>

      <button
        type="button"
        class="rail-create-btn"
        @click="router.push('/create')"
      >
        <AppIcon name="plus" :size="17" />
        <span>Создать героя</span>
      </button>

      <nav class="rail-links">
        <router-link
          v-for="link in navLinks"
          :key="link.to"
          :to="link.to"
          class="rail-link"
          active-class="active"
        >
          <AppIcon :name="link.icon" :size="19" />
          <span>{{ link.name }}</span>
        </router-link>
      </nav>

      <div class="rail-footer">
        <button
          v-if="userStore.canClaimBonus"
          type="button"
          class="rail-bonus-card"
          @click="userStore.claimDailyBonus"
        >
          <AppIcon name="gift" :size="16" />
          <span>Забрать +100</span>
        </button>

        <div class="rail-bottom-bar">
          <CurrencyBadge
            :amount="userStore.balance"
            interactive
            @click="router.push('/store')"
          />
          <button
            type="button"
            class="theme-cycle-btn"
            aria-label="Сменить тему"
            title="Сменить тему"
            @click="prefs.cycleTheme()"
          >
            <AppIcon name="palette" :size="16" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Workspace -->
    <div class="workspace">
      <!-- Compact Mobile Header (< 840px) -->
      <header class="mobile-header">
        <div class="mobile-header-left">
          <div class="mobile-logo-mark">
            <CurrencyMark :size="16" />
          </div>
          <h1 class="mobile-title">{{ pageTitle }}</h1>
        </div>

        <div class="mobile-header-right">
          <button
            v-if="userStore.canClaimBonus"
            type="button"
            class="mobile-bonus-pill"
            aria-label="Забрать ежедневный бонус"
            @click="userStore.claimDailyBonus"
          >
            <AppIcon name="gift" :size="14" />
            <span>+100</span>
          </button>

          <CurrencyBadge
            :amount="userStore.balance"
            interactive
            @click="router.push('/store')"
          />
        </div>
      </header>

      <main class="main-content">
        <div class="content-frame">
          <router-view />
        </div>
      </main>
    </div>

    <!-- Mobile Edge-Docked Navigation Bar (< 840px) -->
    <nav class="mobile-dock" aria-label="Основная навигация">
      <router-link
        v-for="link in navLinks.slice(0, 2)"
        :key="link.to"
        :to="link.to"
        class="dock-item"
        active-class="active"
      >
        <span class="dock-indicator"></span>
        <AppIcon :name="link.icon" :size="20" />
        <span class="dock-label">{{ link.name }}</span>
      </router-link>

      <button
        type="button"
        class="dock-create"
        aria-label="Создать персонажа"
        @click="router.push('/create')"
      >
        <AppIcon name="plus" :size="20" />
      </button>

      <router-link
        v-for="link in navLinks.slice(2)"
        :key="link.to"
        :to="link.to"
        class="dock-item"
        active-class="active"
      >
        <span class="dock-indicator"></span>
        <AppIcon :name="link.icon" :size="20" />
        <span class="dock-label">{{ link.name }}</span>
      </router-link>
    </nav>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  overflow: hidden;
  background-color: var(--bg-base);
}

.desktop-rail {
  display: none;
}

.workspace {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.mobile-header {
  flex-shrink: 0;
  padding: env(safe-area-inset-top) 14px 0;
  height: calc(50px + env(safe-area-inset-top));
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-chrome);
  border-bottom: 1px solid var(--border-subtle);
}

.mobile-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mobile-logo-mark {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--accent-soft);
  border: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
}

.mobile-title {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.3px;
}

.mobile-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mobile-bonus-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.main-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.content-frame {
  height: 100%;
  width: 100%;
  max-width: var(--content-max-width);
  margin: 0 auto;
}

.mobile-dock {
  position: relative;
  z-index: 50;
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 1fr 1fr 56px 1fr 1fr;
  align-items: center;
  height: calc(var(--mobile-nav-height) + env(safe-area-inset-bottom));
  padding: 0 6px env(safe-area-inset-bottom);
  background: var(--bg-chrome);
  border-top: 1px solid var(--border-subtle);
}

.dock-item {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--text-muted);
  text-decoration: none;
  font-size: 10.5px;
  font-weight: 700;
  transition: color 0.16s ease;
}

.dock-indicator {
  position: absolute;
  top: 0;
  width: 24px;
  height: 3px;
  border-radius: 0 0 4px 4px;
  background: transparent;
  transition: background-color 0.16s ease;
}

.dock-item.active {
  color: var(--accent-primary);
}

.dock-item.active .dock-indicator {
  background: var(--accent-primary);
}

.dock-create {
  width: 44px;
  height: 38px;
  margin: 0 auto;
  border-radius: 13px;
  border: none;
  background: var(--accent-gradient);
  color: var(--text-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 14px var(--accent-glow);
  cursor: pointer;
  transition: transform 0.12s ease;
}

.dock-create:active {
  transform: scale(0.92);
}

@media (min-width: 840px) {
  .app-shell {
    flex-direction: row;
  }

  .mobile-header,
  .mobile-dock {
    display: none;
  }

  .desktop-rail {
    position: relative;
    z-index: 20;
    width: var(--sidebar-width);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    padding: 18px 14px;
    background: var(--bg-chrome);
    border-right: 1px solid var(--border-subtle);
  }

  .rail-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 6px 16px;
    cursor: pointer;
  }

  .brand-emblem {
    width: 34px;
    height: 34px;
    border-radius: 11px;
    background: var(--accent-soft);
    border: 1px solid var(--border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .brand-wordmark {
    font-size: 19px;
    font-weight: 900;
    letter-spacing: -0.4px;
  }

  .rail-create-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 11px 14px;
    margin-bottom: 16px;
    border-radius: var(--radius-md);
    border: none;
    background: var(--accent-gradient);
    color: var(--text-on-accent);
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 6px 18px var(--accent-glow);
  }

  .rail-links {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
  }

  .rail-link {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 10px 12px;
    border-radius: var(--radius-md);
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 14px;
    font-weight: 700;
    transition:
      background-color 0.14s ease,
      color 0.14s ease;
  }

  .rail-link:hover {
    background: var(--bg-surface);
    color: var(--text-primary);
  }

  .rail-link.active {
    background: var(--accent-soft);
    color: var(--accent-primary);
  }

  .rail-footer {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 12px;
    border-top: 1px solid var(--border-subtle);
  }

  .rail-bonus-card {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 9px;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-primary);
    background: var(--accent-soft);
    color: var(--accent-primary);
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }

  .rail-bottom-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .theme-cycle-btn {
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
}
</style>
