<!--
  Schermata «Immagini»: le immagini importate, con la loro anteprima nelle righe. Si apre dal menù laterale, voce "Immagini".
  L'elenco, il filtro e il «+» sono quelli comuni dei media (MediaList.vue); qui stanno i testi, l'anteprima e la scelta
  delle immagini da importare: una sola chiede nome e categoria, più d'una entrano con il nome del file (spec Immagini §7.2–7.4).
-->
<script setup lang="ts">
import { shallowRef } from 'vue'
import type { DateKey } from '../../core/dates'
import type { ImageDocument } from '../../core/model'
import { pickImages } from '../../platform/images'
import MediaList from '../components/MediaList.vue'
import MediaThumb from '../components/MediaThumb.vue'
import { type ImportTarget, useMediaImport } from '../mediaImport'
import { useRepo } from '../repo'
import { useViewer } from '../viewer'

/** Le immagini importate, filtrabili per categoria; un tocco le apre a schermo intero. */
// Prop: `today`, la data di oggi, per scrivere la data di import.
defineProps<{ today: DateKey }>()

const repo = useRepo()
const media = useMediaImport()
const viewer = useViewer()

/** Vero mentre il selettore del telefono è aperto. Sta qui e non in mediaImport.ts: se Android lo chiude senza avvisare, riaprire la schermata sblocca il «+». */
const choosing = shallowRef(false)

/** Il «+»: fa scegliere una o più immagini e le importa dove dice `target`. Con un import già in corso non fa niente. */
async function importImages(target: ImportTarget): Promise<void> {
  if (choosing.value || media.busy.value) return
  choosing.value = true
  let files: File[]
  try {
    files = await pickImages()
  } finally {
    choosing.value = false
  }
  await media.importImages(repo, files, target)
}

/** Un tocco apre quell'immagine a schermo intero; si scorrono quelle visibili con questo filtro, senza quelle con «File mancante». */
function open(doc: ImageDocument, present: ImageDocument[]): void {
  viewer.open(present.map(({ name, fileName }) => ({ name, fileName })), present.findIndex(d => d.id === doc.id) + 1, doc.reserved)
}
</script>

<template>
  <MediaList
    kind="image"
    :today="today"
    title="Immagini"
    all="Tutte"
    add-label="Importa immagini"
    missing-text="Il file non c'è più. Reimporta l'immagine."
    :empty="{ icon: 'photo_library', title: 'Nessuna immagine', text: 'Importa uno screenshot o una foto: restano solo sul telefono.' }"
    empty-filtered="Nessuna immagine in questa categoria"
    @add="importImages"
    @open="open"
  >
    <template #lead="{ doc, missing }"><MediaThumb :thumb="doc.thumb" :missing="missing" :reserved="doc.reserved" /></template>
  </MediaList>
</template>
