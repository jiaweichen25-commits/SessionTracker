<!--
  Schermata «Leggere»: i PDF importati, divisi per categoria, da leggere dentro l'app.
  Si apre dal menù laterale, voce "Leggere". Per ora è solo la barra in alto: l'elenco arriva col Task 8.
-->
<script setup lang="ts">
import type { DateKey } from '../../core/dates'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'

/** Elenco dei PDF importati. */
// Prop: `today`, la data di oggi; decide come scrivere la data di import (con l'anno solo se non è quello in corso).
defineProps<{ today: DateKey }>()

const layers = useLayers()
</script>

<template>
  <section class="screen" aria-label="Leggere">
    <TopBar title="Leggere" nav="back" @nav="layers.close()" />
  </section>
</template>
