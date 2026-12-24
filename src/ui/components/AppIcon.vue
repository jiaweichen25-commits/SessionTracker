<!--
  Un'icona dell'app: di solito un glifo di Material Symbols; per i nomi in DRAWN un disegno fatto per SessionTracker, con la stessa
  griglia da 24 e lo stesso tratto da 2. Ha sempre la classe `ms` ed è grande quanto il carattere, quindi si usa allo stesso modo.
  La usano il menù, gli stati vuoti, il lettore degli audio e il Cestino.
-->
<script setup lang="ts">
import { computed } from 'vue'

const { name, filled = false } = defineProps<{
  /** Il nome di un glifo di Material Symbols, o di un disegno (`audio`). */
  name: string
  /** Piena: la voce attiva del menù. I glifi li riempie già il CSS. */
  filled?: boolean
}>()

/** `shape` si riempie quando l'icona è piena, `lines` no. */
const DRAWN: Record<string, { shape: string; lines: string }> = {
  // Play con le onde, scelta dall'utente il 2026-12-24; la stessa in ic_stat_audio.xml, per la notifica.
  audio: { shape: 'M4 6v12l9-6z', lines: 'M16 9a4.2 4.2 0 0 1 0 6M18.6 6a8.5 8.5 0 0 1 0 12' },
}
const drawing = computed(() => (Object.hasOwn(DRAWN, name) ? DRAWN[name] : null))
</script>

<template>
  <svg v-if="drawing" class="ms" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="drawing.shape" :fill="filled ? 'currentColor' : 'none'" />
    <path :d="drawing.lines" />
  </svg>
  <span v-else class="ms" aria-hidden="true">{{ name }}</span>
</template>
