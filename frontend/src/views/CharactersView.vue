<script setup lang="ts">
import VirtualCharacterGrid from "@/components/VirtualCharacterGrid.vue";

defineOptions({ name: "CharactersView" });
</script>

<template>
  <div class="view page-in">
    <VirtualCharacterGrid />
  </div>
</template>

<style scoped>
.view {
  height: 100%;
  width: 100%;
  overflow: hidden;
}
</style>
