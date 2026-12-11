<!--
  Schermata Archivio: le giornate più vecchie di quelle nelle tre tab, ognuna con quante task sono state fatte e quante no.
  Si apre dal menù laterale, voce "Archivio".
  Un tocco su una giornata la apre sopra l'elenco, in sola lettura (componente ArchiveDay).
-->
<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { archiveTitle, type DateKey, doneCount } from '../../core/dates'
import ArchiveDay from '../components/ArchiveDay.vue'
import EmptyState from '../components/EmptyState.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'

/** Le giornate più vecchie delle tre tab, dalla più recente; un tocco ne apre una in sola lettura, come livello che Indietro chiude. */
// Prop: `today`, la data di oggi; serve per i titoli delle righe (con l'anno solo se non è quello in corso).
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
// Per ogni giornata: data, task fatte e non fatte. Vale null finché il database non risponde, così lo stato vuoto non compare per sbaglio.
const days = useLiveQuery(() => repo.archiveSummary(), null as Array<{ date: DateKey; done: number; open: number }> | null)
// Le righe da disegnare: titolo ("Sabato 5 dicembre") e conteggio ("3 fatte, 1 non fatta").
const rows = computed(() => days.value?.map(d => ({ date: d.date, title: archiveTitle(d.date, today), count: doneCount(d.done, d.open) })) ?? null)
/** La giornata mostrata in sola lettura; resta impostata mentre la sua vista scivola via. */
const openDate = shallowRef<DateKey | null>(null)
// Vero con una giornata aperta: allora la barra e l'elenco sotto diventano inert (non rispondono né ai tocchi né al focus).
const dayOpen = computed(() => layers.isOpen('archiveDay') && openDate.value !== null)
// Vero quando l'elenco è scorso in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/** Un tocco su una riga: ricorda la giornata e apre il livello 'archiveDay'. */
function show(date: DateKey): void {
  openDate.value = date
  layers.open('archiveDay')
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Archivio">
    <TopBar title="Archivio" nav="back" :inert="dayOpen" @nav="layers.close()" />
    <div class="content" :inert="dayOpen" @scroll="onScroll">
      <div class="pane">
        <ul v-if="rows && rows.length > 0" class="list archive-list">
          <li v-for="row in rows" :key="row.date" class="row archive-row">
            <button class="row-main" @click="show(row.date)">
              <span class="headline"><span>{{ row.title }}</span></span>
              <span class="supporting"><span class="meta">{{ row.count }}</span></span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows" icon="inventory_2" title="Archivio vuoto" text="Qui finiscono le giornate più vecchie di quelle nelle tab." />
      </div>
    </div>
    <Transition name="screen">
      <ArchiveDay v-if="dayOpen && openDate" :key="openDate" :date="openDate" :today="today" />
    </Transition>
  </section>
</template>
