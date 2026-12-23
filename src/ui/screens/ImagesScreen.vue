<!--
  Schermata «Immagini»: le immagini importate, con la loro anteprima nelle righe. Si apre dal menù laterale, voce "Immagini".
  L'elenco, il filtro e il «+» sono quelli comuni dei media (MediaList.vue); qui stanno i testi e l'anteprima (spec Immagini §7.2).
-->
<script setup lang="ts">
import type { DateKey } from '../../core/dates'
import MediaList from '../components/MediaList.vue'
import MediaThumb from '../components/MediaThumb.vue'

/** Le immagini importate, filtrabili per categoria. */
// Prop: `today`, la data di oggi, per scrivere la data di import.
defineProps<{ today: DateKey }>()
</script>

<template>
  <MediaList
    kind="image"
    :today="today"
    title="Immagini"
    all="Tutte"
    add-label="Importa immagini"
    missing-text="Il file non c'è più. Reimporta l'immagine."
    :empty="{ icon: 'image', title: 'Nessuna immagine', text: 'Importa uno screenshot o una foto: restano solo sul telefono.' }"
    empty-filtered="Nessuna immagine in questa categoria"
  >
    <template #lead="{ doc, missing }"><MediaThumb :thumb="doc.thumb" :missing="missing" /></template>
  </MediaList>
</template>
