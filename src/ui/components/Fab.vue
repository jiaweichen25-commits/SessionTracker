<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <button class="fab" :aria-label="label"><span class="ms" aria-hidden="true">add</span></button>
</template>
