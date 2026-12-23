<!--
  Schermata «Leggere»: i PDF importati, con il numero di pagine nelle righe. Si apre dal menù laterale, voce "Leggere".
  L'elenco, il filtro e il «+» sono quelli comuni dei media (MediaList.vue); qui stanno i testi, la scelta del file da importare
  (che viene copiato a pezzi, con l'avanzamento) e l'apertura del lettore (spec Leggere §7.2).
-->
<script setup lang="ts">
import { shallowRef } from 'vue'
import type { DateKey } from '../../core/dates'
import { pickPdf } from '../../platform/documentFiles'
import MediaList from '../components/MediaList.vue'
import { useMediaImport } from '../mediaImport'
import { useReader } from '../reader'
import { useRepo } from '../repo'

/** I PDF importati, filtrabili per categoria; un tocco apre il lettore. */
// Prop: `today`, la data di oggi, per scrivere la data di import.
defineProps<{ today: DateKey }>()

const repo = useRepo()
const media = useMediaImport()
// Il lettore: open(id) apre quel PDF sul livello 'reader'.
const reader = useReader()

/** Vero mentre il selettore del telefono è aperto. Sta qui e non in mediaImport.ts: se Android lo chiude senza avvisare, riaprire la schermata sblocca il «+». */
const choosing = shallowRef(false)

/** Il «+»: fa scegliere un PDF e lo importa nella categoria del filtro. Con un import già in corso non fa niente. */
async function importPdf(categoryId: string | null): Promise<void> {
  if (choosing.value || media.busy.value) return
  choosing.value = true
  let file: File | null
  try {
    file = await pickPdf()
  } finally {
    choosing.value = false
  }
  if (file) await media.importPdf(repo, file, categoryId)
}
</script>

<template>
  <MediaList
    kind="pdf"
    :today="today"
    title="Leggere"
    all="Tutti"
    add-label="Importa un PDF"
    missing-text="Il file non c'è più. Reimporta il PDF."
    :empty="{ icon: 'menu_book', title: 'Nessun PDF', text: 'Importa una dispensa o delle slide: restano solo sul telefono.' }"
    empty-filtered="Nessun PDF in questa categoria"
    @add="importPdf"
    @open="doc => reader.open(doc.id)"
  >
    <template #meta="{ doc }">{{ doc.pageCount === 1 ? '1 pagina' : `${doc.pageCount} pagine` }}</template>
  </MediaList>
</template>
