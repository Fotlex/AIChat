<template>
  <div class="blank-shell">
    <div class="atelier-backdrop" aria-hidden="true"></div>
    <router-view />
  </div>
</template>

<style scoped>
.blank-shell {
  position: relative;
  height: 100%;
  width: 100%;
  background: var(--bg-base);
}
</style>
