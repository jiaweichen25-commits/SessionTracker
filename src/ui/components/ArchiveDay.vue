<!--
  Una giornata dell'Archivio aperta in sola lettura, come schermata sopra l'Archivio (livello 'archiveDay').
  La apre ArchiveScreen; la freccia indietro la chiude.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { archiveTitle, type DateKey } from '../../core/dates'
import type { EntryView } from '../../core/model'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'
import TaskList from './TaskList.vue'
import TopBar from './TopBar.vue'

/**
 * Una giornata archiviata, in sola lettura: la stessa lista della giornata, senza caselle attive, modifica o riordino.
 * `date`: il giorno da mostrare; `today`: la data di oggi, per il titolo (l'anno compare solo se è un altro).
 */
const { date, today } = defineProps<{ date: DateKey; today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
/*
 * Il genitore usa la data come key di questo componente: la lettura nasce per un solo giorno e non deve mai cambiare.
 * Finché il database non risponde vale null, e la lista non compare.
 */
const entries = useLiveQuery(() => repo.dayEntries(date), null as EntryView[] | null)
const title = computed(() => archiveTitle(date, today))
</script>

<template>
  <section class="screen" :aria-label="title">
    <TopBar :title="title" nav="back" @nav="layers.close()" />
    <div class="content">
      <div class="pane">
        <TaskList v-if="entries" :entries="entries" :date="date" :today="today" readonly />
      </div>
    </div>
  </section>
</template>
