<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

/** A modal sheet from the bottom. `covered`: a dialog sits above it, so it takes no input. */
const props = defineProps<{ open: boolean; covered?: boolean; labelledby: string }>()

const el = ref<HTMLElement>()
const shown = ref(false)
watch(
  () => props.open,
  open => {
    shown.value = open
  },
)
onMounted(() => {
  void el.value?.offsetWidth // start from the closed position, so opening slides up
  shown.value = props.open
})
</script>

<template>
  <section ref="el" class="sheet" :class="{ open: shown }" role="dialog" aria-modal="true" :aria-labelledby="labelledby" :inert="!shown || covered">
    <div class="handle" aria-hidden="true"></div>
    <slot />
  </section>
</template>
