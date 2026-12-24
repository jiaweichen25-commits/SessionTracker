<!--
  Schermata «Audio»: gli audio importati, con la loro durata nelle righe. Si apre dal menù laterale, voce "Audio".
  L'elenco, il filtro e il «+» sono quelli comuni dei media (MediaList.vue); qui stanno i testi, la durata, la scelta dei file da
  importare, e «In ascolto» o «In pausa» sull'audio caricato. Un tocco apre il lettore e fa partire l'audio dal punto in cui si era (spec Audio §7.2).
-->
<script setup lang="ts">
import { shallowRef } from 'vue'
import { clock } from '../../core/audio'
import type { DateKey } from '../../core/dates'
import type { AudioDocument } from '../../core/model'
import { pickAudio } from '../../platform/audioPlayer'
import MediaList from '../components/MediaList.vue'
import { useMediaImport } from '../mediaImport'
import { usePlayer } from '../player'
import { useRepo } from '../repo'

/** Gli audio importati, filtrabili per categoria; un tocco li fa partire. */
// Prop: `today`, la data di oggi, per scrivere la data di import.
defineProps<{ today: DateKey }>()

const repo = useRepo()
const media = useMediaImport()
const { id: loadedId, state, play } = usePlayer()

/** La durata, se il file la dice. */
const duration = (doc: AudioDocument): string | null => (doc.durationMs === null ? null : clock(doc.durationMs))
const isLoaded = (doc: AudioDocument): boolean => doc.id === loadedId.value

/** Vero mentre il selettore del telefono è aperto. Sta qui e non in mediaImport.ts: se Android lo chiude senza avvisare, riaprire la schermata sblocca il «+». */
const choosing = shallowRef(false)

/** Il «+»: fa scegliere uno o più audio e li importa nella categoria del filtro. Con un import già in corso non fa niente. */
async function importAudio(categoryId: string | null): Promise<void> {
  if (choosing.value || media.busy.value) return
  choosing.value = true
  let files: File[]
  try {
    files = await pickAudio()
  } finally {
    choosing.value = false
  }
  await media.importAudio(repo, files, categoryId)
}
</script>

<template>
  <MediaList
    kind="audio"
    :today="today"
    title="Audio"
    all="Tutti"
    add-label="Importa audio"
    missing-text="Il file non c'è più. Reimporta l'audio."
    :empty="{ icon: 'headphones', title: 'Nessun audio', text: 'Importa un podcast o una lezione: restano solo sul telefono.' }"
    empty-filtered="Nessun audio in questa categoria"
    :meta="duration"
    :has-status="isLoaded"
    @add="importAudio"
    @open="doc => play(repo, doc.id)"
  >
    <!-- Appena toccato, prima che il lettore risponda, è già «In ascolto» -->
    <template #status>
      <template v-if="state === null || state.playing"><span class="ms" aria-hidden="true">graphic_eq</span>In ascolto</template>
      <template v-else><span class="ms" aria-hidden="true">pause</span>In pausa</template>
    </template>
  </MediaList>
</template>
