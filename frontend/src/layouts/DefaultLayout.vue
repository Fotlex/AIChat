<script setup lang="ts">
import { useRoute } from "vue-router";
import { computed } from "vue";
import TopNav from "@/components/TopNav.vue";
import BottomNav from "@/components/BottomNav.vue";

const route = useRoute();
const pageTitle = computed(() => (route.meta.title as string) || "");
</script>

<template>
  <div class="default-layout">
    <div class="cosmic-backdrop" aria-hidden="true"></div>
    <TopNav :title="pageTitle" />
    <main class="main-content">
      <router-view />
    </main>
    <BottomNav />
  </div>
</template>

<style scoped>
.default-layout {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  overflow: hidden;
  background-color: var(--bg-base);
}

.main-content {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
  padding-top: calc(54px + env(safe-area-inset-top));
  padding-bottom: calc(84px + env(safe-area-inset-bottom));
}
</style>
