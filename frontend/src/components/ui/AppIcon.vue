<script lang="ts">
export type { IconName } from "./icons";
</script>

<script setup lang="ts">
import { ICONS, type IconName } from "./icons";

withDefaults(
  defineProps<{
    name: IconName;
    size?: number;
    stroke?: number;
  }>(),
  {
    size: 20,
    stroke: 1.8,
  },
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="app-icon"
    aria-hidden="true"
    focusable="false"
    v-html="ICONS[name]"
  ></svg>
</template>
