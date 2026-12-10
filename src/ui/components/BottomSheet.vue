<script setup lang="ts">
import { onMounted, shallowRef, useTemplateRef, watch } from 'vue'

/** A modal sheet from the bottom. `covered`: a dialog sits above it, so it takes no input. */
const { open, covered = false, labelledby } = defineProps<{ open: boolean; covered?: boolean; labelledby: string }>()

const sheet = useTemplateRef<HTMLElement>('sheet')
/** Follows `open`, but starts false so the first opening slides up from the closed position. */
const shown = shallowRef(false)
watch(
  () => open,
  isOpen => {
    shown.value = isOpen
  },
)
onMounted(() => {
  void sheet.value?.offsetWidth
  shown.value = open
})
</script>

<template>
  <section ref="sheet" class="sheet" :class="{ open: shown }" role="dialog" aria-modal="true" :aria-labelledby="labelledby" :inert="!shown || covered">
    <div class="handle" aria-hidden="true"></div>
    <slot />
  </section>
</template>
