<!--
  Il segno di una categoria: la sua forma (stella, esagono, rombo, cuore…) piena, nel suo colore.
  Prende il posto del pallino nelle righe, nelle intestazioni di Più avanti, nei chip e nella schermata Note;
  nel pannello della categoria mostra le forme da scegliere.
  È decorativo: il nome della categoria, o della forma, si legge accanto o sul pulsante.
-->
<script setup lang="ts">
import { computed } from 'vue'
import type { ColorIndex, Shape } from '../../core/model'
import { drawingOf } from '../shapes'

/** `shape`: la forma; `colorIndex`: il colore (--cat-1 … --cat-13), null per il grigio dei testi secondari; `size`: la grandezza in px, di base 16. */
const { shape, colorIndex, size = 16 } = defineProps<{ shape: Shape; colorIndex: ColorIndex | null; size?: number }>()

/** Un tracciato ha anche un contorno dello stesso colore, che arrotonda appena gli angoli come nei glifi. */
const drawing = computed(() => drawingOf(shape))
const style = computed(() => ({ color: colorIndex === null ? 'var(--on-surface-variant)' : `var(--cat-${colorIndex})`, fontSize: `${size}px` }))
</script>

<template>
  <svg v-if="'path' in drawing" class="mark" :data-shape="shape" :style="style" width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path :d="drawing.path" /></svg>
  <span v-else class="ms fill mark" :data-shape="shape" :style="style" aria-hidden="true">{{ drawing.glyph }}</span>
</template>
