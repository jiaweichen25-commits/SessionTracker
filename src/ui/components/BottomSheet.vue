<!--
  Il pannello dal basso, modale: solo la cornice che sale e scende; il contenuto arriva dallo slot e la maniglia in alto è decorativa.
  Lo usano TaskSheet, NoteSheet e CategorySheet. Lo scrim e la chiusura con Indietro li gestisce App.vue.
-->
<script setup lang="ts">
import { onMounted, shallowRef, useTemplateRef, watch } from 'vue'

/**
 * Un pannello modale che sale dal basso. `open`: visibile (livello 'sheet' aperto); `covered`: sopra c'è un dialog,
 * quindi non accetta input; `labelledby`: id del titolo che dà il nome al pannello. Chiuso o coperto, è inert.
 */
const { open, covered = false, labelledby } = defineProps<{ open: boolean; covered?: boolean; labelledby: string }>()

const sheet = useTemplateRef<HTMLElement>('sheet')
/** Segue `open`, ma parte da false, così la prima apertura sale dalla posizione chiusa. */
const shown = shallowRef(false)
watch(
  () => open,
  isOpen => {
    shown.value = isOpen
  },
)
onMounted(() => {
  // Leggere una misura obbliga il browser a fissare la posizione chiusa, prima che la classe "open" avvii la salita.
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
