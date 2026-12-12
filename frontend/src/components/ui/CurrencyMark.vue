<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 16 });
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    class="gem"
    aria-hidden="true"
    focusable="false"
  >
    <path class="gem-l" d="M12 2.6 20.4 7.4v9.2L12 21.4 3.6 16.6V7.4Z" />
    <path class="gem-t" d="M12 2.6 20.4 7.4 12 12.2 3.6 7.4Z" />
    <path class="gem-r" d="M12 12.2 20.4 7.4v9.2L12 21.4Z" />
  </svg>
</template>
