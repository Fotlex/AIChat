<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number;
  }>(),
  {
    size: 16,
  },
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    class="currency-mark"
    aria-hidden="true"
  >
    <path
      d="M12 2L20.5 9.5L12 22L3.5 9.5L12 2Z"
      fill="url(#aichat-prism-grad)"
    />
    <path
      d="M12 2L15.8 9.5L12 22L8.2 9.5L12 2Z"
      fill="rgba(255,255,255,0.28)"
    />
    <path
      d="M3.5 9.5H20.5"
      stroke="rgba(255,255,255,0.45)"
      stroke-width="1.2"
    />
    <defs>
      <linearGradient
        id="aichat-prism-grad"
        x1="3.5"
        y1="2"
        x2="20.5"
        y2="22"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stop-color="var(--currency-primary)" />
        <stop offset="100%" stop-color="var(--currency-secondary)" />
      </linearGradient>
    </defs>
  </svg>
</template>

<style scoped>
.currency-mark {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
