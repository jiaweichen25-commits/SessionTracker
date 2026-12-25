<!--
  Un'icona dell'app: di solito un glifo di Material Symbols; per i nomi in DRAWN un disegno fatto per SessionTracker, con la stessa
  griglia da 24 e, se non è detto altro, lo stesso tratto da 2. Ha sempre la classe `ms` ed è grande quanto il carattere, quindi si usa allo stesso modo.
  La usano il menù, gli stati vuoti, il lettore degli audio, le anteprime che mancano e il Cestino.
-->
<script setup lang="ts">
import { computed } from 'vue'

const { name, filled = false } = defineProps<{
  /** Il nome di un glifo di Material Symbols, o di un disegno (`audio`, `video`). */
  name: string
  /** Piena: la voce attiva del menù. I glifi li riempie già il CSS. */
  filled?: boolean
}>()

/** `shape` si riempie quando l'icona è piena, `lines` mai, `dot` è pieno sempre; `stroke` è lo spessore del tratto, 2 se manca. */
const DRAWN: Record<string, { shape?: string; lines: string; dot?: string; stroke?: number }> = {
  // Play con le onde, scelta dall'utente il 2026-12-24; la stessa in ic_stat_audio.xml, per la notifica.
  audio: { shape: 'M4 6v12l9-6z', lines: 'M16 9a4.2 4.2 0 0 1 0 6M18.6 6a8.5 8.5 0 0 1 0 12' },
  // Cerchio, quattro angoli e pallino, scelta dall'utente il 2026-12-26; il tratto è più sottile, o a 24px si impasta.
  video: {
    lines: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zM7 9.5V7h2.5M14.5 7H17v2.5M17 14.5V17h-2.5M9.5 17H7v-2.5',
    dot: 'M12 9.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 0 0 0-5.2z',
    stroke: 1.7,
  },
}
const drawing = computed(() => (Object.hasOwn(DRAWN, name) ? DRAWN[name] : null))
</script>

<template>
  <svg v-if="drawing" class="ms" :data-icon="name" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="drawing.stroke ?? 2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path v-if="drawing.shape" :d="drawing.shape" :fill="filled ? 'currentColor' : 'none'" />
    <path :d="drawing.lines" />
    <path v-if="drawing.dot" :d="drawing.dot" fill="currentColor" stroke="none" />
  </svg>
  <span v-else class="ms" aria-hidden="true">{{ name }}</span>
</template>
