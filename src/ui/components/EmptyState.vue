<script setup lang="ts">
defineProps<{ icon: string; title: string; text: string }>()
</script>

<template>
  <div class="empty">
    <span class="ms" aria-hidden="true">{{ icon }}</span>
    <h2>{{ title }}</h2>
    <p>{{ text }}</p>
  </div>
</template>
