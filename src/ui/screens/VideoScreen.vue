<!--
  Schermata «Video»: i video importati, con un fotogramma e la durata nelle righe. Si apre dal menù laterale, voce "Video".
  L'elenco, il filtro e il «+» sono quelli comuni dei media (MediaList.vue); qui stanno i testi, l'anteprima, la durata e la scelta dei video
  da importare. Un tocco apre il lettore, che parte dal punto in cui si era (spec Video §7.2).
-->
<script setup lang="ts">
import { shallowRef } from 'vue'
import { clock } from '../../core/audio'
import type { DateKey } from '../../core/dates'
import type { VideoDocument } from '../../core/model'
import { type PickedVideo, pickVideos } from '../../platform/videos'
import MediaList from '../components/MediaList.vue'
import MediaThumb from '../components/MediaThumb.vue'
import { type ImportTarget, useMediaImport } from '../mediaImport'
import { useRepo } from '../repo'
import { useWatching } from '../watching'

/** I video importati, filtrabili per categoria; un tocco li fa partire. */
// Prop: `today`, la data di oggi, per scrivere la data di import.
defineProps<{ today: DateKey }>()

const repo = useRepo()
const media = useMediaImport()
const watching = useWatching()

/** La durata, se il file la dice. */
const duration = (doc: VideoDocument): string | null => (doc.durationMs === null ? null : clock(doc.durationMs))

/** Vero mentre il selettore del telefono è aperto. Sta qui e non in mediaImport.ts: se Android lo chiude senza avvisare, riaprire la schermata sblocca il «+». */
const choosing = shallowRef(false)

/** Il «+»: fa scegliere uno o più video e li importa dove dice `target`. Con un import già in corso lo dice MediaList. */
async function importVideos(target: ImportTarget): Promise<void> {
  if (choosing.value || media.busy.value) return
  choosing.value = true
  let videos: PickedVideo[]
  try {
    videos = await pickVideos()
  } finally {
    choosing.value = false
  }
  await media.importVideos(repo, videos, target)
}
</script>

<template>
  <MediaList
    kind="video"
    :today="today"
    title="Video"
    all="Tutti"
    add-label="Importa video"
    missing-text="Il file non c'è più. Reimporta il video."
    :empty="{ icon: 'theaters', title: 'Nessun video', text: 'Importa una lezione o una ripresa: restano solo sul telefono.' }"
    empty-filtered="Nessun video in questa categoria"
    :meta="duration"
    @add="importVideos"
    @open="doc => watching.open(doc)"
  >
    <template #lead="{ doc, missing }"><MediaThumb :thumb="doc.thumb" :missing="missing" :reserved="doc.reserved" icon="theaters" /></template>
  </MediaList>
</template>
