<script setup lang="ts">
import { computed, watch } from "vue";
import { useRoute } from "vue-router";
import AppHeader from "@/components/shell/AppHeader.vue";
import IslandDock from "@/components/shell/IslandDock.vue";
import ToastHost from "@/components/shell/ToastHost.vue";
import { useAuthStore } from "@/store/auth";
import { useUserStore } from "@/store/user";

const KEEP_ALIVE = ["CharactersView", "ChatsView"];

const route = useRoute();
const authStore = useAuthStore();
const userStore = useUserStore();

const hasChrome = computed(() => route.meta.tab === true);

watch(
  () => authStore.isAuthenticated,
  (ok) => {
    if (ok) void userStore.bootstrap();
  },
  { immediate: true },
);
</script>

<template>
  <div class="shell" :class="{ 'with-chrome': hasChrome }">
    <div class="ambient" aria-hidden="true"></div>

    <AppHeader v-if="hasChrome" />

    <main class="shell-body">
      <router-view v-slot="{ Component, route: r }">
        <keep-alive :include="KEEP_ALIVE" :max="3">
          <component
            :is="Component"
            :key="r.meta.keepAlive ? String(r.name) : r.path"
          />
        </keep-alive>
      </router-view>
    </main>

    <IslandDock v-if="hasChrome" />
    <ToastHost />
  </div>
</template>

<style>
.shell {
  position: relative;
  height: var(--app-h);
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  --dock-space: calc(24px + var(--safe-bottom));
}

.shell.with-chrome {
  --dock-space: calc(var(--dock-h) + 26px + var(--safe-bottom));
}

.shell-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
}

@media (min-width: 900px) {
  .shell.with-chrome {
    padding-left: calc(var(--rail-w) + 24px);
    --dock-space: 32px;
  }
}
</style>
