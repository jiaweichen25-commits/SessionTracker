<!--
  Il segno di una categoria: la sua forma (stella, cerchio, quadrato, triangolo, esagono) piena, nel suo colore.
  Prende il posto del pallino nelle righe, nelle intestazioni di Più avanti, nei chip e nella schermata Note.
  È decorativo: il nome della categoria è sempre scritto accanto.
-->
<script setup lang="ts">
import { computed } from 'vue'
import type { ColorIndex, Shape } from '../../core/model'
import { glyphOf } from '../shapes'

/** `shape`: la forma; `colorIndex`: il colore (--cat-1 … --cat-8); `size`: la grandezza in px, di base 16. */
const { shape, colorIndex, size = 16 } = defineProps<{ shape: Shape; colorIndex: ColorIndex; size?: number }>()

const glyph = computed(() => glyphOf(shape))
const style = computed(() => ({ color: `var(--cat-${colorIndex})`, fontSize: `${size}px` }))
</script>

<template>
  <span class="ms fill mark" :data-shape="shape" :style="style" aria-hidden="true">{{ glyph }}</span>
</template>
