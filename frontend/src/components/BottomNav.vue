<script setup lang="ts">
import { navLinks } from "@/router/navigation";
</script>

<template>
  <nav class="bottom-nav-wrap" aria-label="Основная навигация">
    <div class="bottom-nav-pill">
      <router-link
        v-for="link in navLinks"
        :key="link.to"
        :to="link.to"
        class="nav-button"
        active-class="active"
      >
        <component :is="link.icon" class="nav-icon" />
        <span class="nav-label">{{ link.name }}</span>
      </router-link>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav-wrap {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(10px + env(safe-area-inset-bottom));
  z-index: 100;
  display: flex;
  justify-content: center;
  padding: 0 16px;
  pointer-events: none;
}

.bottom-nav-pill {
  pointer-events: auto;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  align-items: center;
  width: 100%;
  max-width: 440px;
  height: 62px;
  padding: 6px;
  border-radius: var(--radius-pill);
  background: var(--bg-chrome);
  border: 1px solid var(--border-strong);
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
}

.nav-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 100%;
  border-radius: var(--radius-pill);
  color: var(--text-muted);
  text-decoration: none;
  font-size: 11px;
  font-weight: 600;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    transform 0.12s ease;
}

.nav-button:active {
  transform: scale(0.94);
}

.nav-icon {
  width: 22px;
  height: 22px;
}

.nav-button.active {
  color: var(--text-primary);
  background: radial-gradient(
    circle at 50% 0%,
    var(--accent-glow),
    rgba(255, 255, 255, 0.06)
  );
}

.nav-button.active .nav-icon {
  color: var(--accent-primary);
}
</style>
