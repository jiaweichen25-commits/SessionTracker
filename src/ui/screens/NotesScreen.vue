<!--
  Schermata Note: osservazioni, pensieri e credenziali, dalla più recente, ognuna con la sua data.
  Si apre dal menù laterale, voce "Note". In alto i chip filtrano: «Tutte», «Riservata» (la categoria speciale, spec 1.1 §7.2)
  e le categorie delle note; un tocco su una nota la apre nel pannello (per una riservata, dopo impronta o PIN); il FAB ne crea
  una nuova, già nella categoria del filtro (o già riservata).
-->
<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { Category, NoteSummary } from '../../core/model'
import { unlock } from '../../platform/deviceLock'
import CategoryMark from '../components/CategoryMark.vue'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useNoteSheet } from '../sheets'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** Note dalla più recente, filtrabili per categoria; un tocco la apre nel pannello della nota. */
// Prop: `today`, la data di oggi; decide come scrivere la data delle note (con l'anno solo se non è quello in corso).
const { today } = defineProps<{ today: DateKey }>()

/** Il filtro della categoria speciale «Riservata»: non è un record delle categorie, solo un valore del filtro. */
const RESERVED = 'reserved'
/** Il nome di una nota riservata senza titolo (arriva solo da dati incoerenti): il testo non si mostra mai. */
const RESERVED_LABEL = 'Nota riservata'

const repo = useRepo()
const layers = useLayers()
// Il pannello della nota: open(id) apre una nota esistente, open(null, { categoryId }) una nuova (dal FAB).
const noteSheet = useNoteSheet()
// Le note, senza il testo delle riservate; null finché il database non risponde (intanto niente stato vuoto).
const notes = useLiveQuery(() => repo.notes(), null as NoteSummary[] | null)
// Le categorie delle note, per il filtro e per il segno nelle righe.
const categories = useLiveQuery(() => repo.categories('note'), [] as Category[])
/** Il filtro: null = "Tutte", RESERVED = «Riservata», altrimenti l'id di una categoria. Riparte da "Tutte" ogni volta che la schermata si apre (si rimonta). */
const filter = shallowRef<string | null>(null)
// Se la categoria del filtro viene eliminata, il filtro torna a "Tutte". «Riservata» non si elimina.
watch(categories, list => {
  if (filter.value && filter.value !== RESERVED && !list.some(c => c.id === filter.value)) filter.value = null
})

/** I chip delle categorie normali, con il segno; «Tutte» e «Riservata» stanno sempre prima, nel template. */
const filterChips = computed(() => categories.value.map(c => ({ id: c.id, name: c.name, shape: c.shape, colorIndex: c.colorIndex, pressed: filter.value === c.id })))
/**
 * Le righe da disegnare. Con il titolo: il titolo e sotto l'inizio del testo; senza: il testo. Una riservata mostra il titolo
 * (o "Nota riservata") e sotto lo scudo con «Riservata», mai il testo. Poi il segno e il nome della categoria, se c'è, e la data ("mer 9 dic").
 */
const rows = computed(() => {
  if (!notes.value) return null
  const byId = new Map(categories.value.map(c => [c.id, c]))
  return notes.value
    .filter(n => filter.value === null || (filter.value === RESERVED ? n.reserved : n.categoryId === filter.value))
    .map(n => ({
      id: n.id,
      reserved: n.reserved,
      headline: n.title || (n.reserved ? RESERVED_LABEL : n.preview),
      preview: !n.reserved && n.title ? n.preview : null,
      category: (n.categoryId && byId.get(n.categoryId)) || null,
      date: noteDate(n.createdAt, today),
    }))
})
// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
// Animazione delle righe (useFlip): quando le note cambiano, le righe ([data-id]) scivolano al nuovo posto e quelle nuove compaiono con un lampo.
useFlip(pane, rows)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/** Il FAB: una nota nuova nella categoria del filtro, oppure già riservata (e senza categoria) con il filtro «Riservata». */
function newNote(): void {
  if (filter.value === RESERVED) noteSheet.open(null, { reserved: true })
  else noteSheet.open(null, { categoryId: filter.value })
}

/** Vero mentre si aspetta la risposta a impronta o PIN: altri tocchi non chiedono di nuovo. */
let unlocking = false

/** Apre la nota nel pannello; una riservata solo dopo impronta o PIN (se l'utente annulla, non succede niente). */
async function openNote(row: { id: string; reserved: boolean; headline: string }): Promise<void> {
  if (!row.reserved) {
    noteSheet.open(row.id)
    return
  }
  if (unlocking) return
  unlocking = true
  try {
    if (await unlock(`Apri la nota «${row.headline}»`)) noteSheet.open(row.id)
  } finally {
    unlocking = false
  }
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Note">
    <TopBar title="Note" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="onScroll">
      <div class="chips filter" role="group" aria-label="Filtra per categoria">
        <button class="chip" :aria-pressed="filter === null" @click="filter = null"><span class="ms chk" aria-hidden="true">check</span>Tutte</button>
        <button class="chip" :aria-pressed="filter === RESERVED" @click="filter = RESERVED">
          <span class="ms chk" aria-hidden="true">check</span><span class="ms special" aria-hidden="true">shield_lock</span>Riservata
        </button>
        <button v-for="c in filterChips" :key="c.id" class="chip" :aria-pressed="c.pressed" @click="filter = c.id">
          <span class="ms chk" aria-hidden="true">check</span><CategoryMark :shape="c.shape" :color-index="c.colorIndex" />{{ c.name }}
        </button>
      </div>
      <div ref="pane" class="pane">
        <ul v-if="rows && rows.length > 0" class="list">
          <li v-for="row in rows" :key="row.id" class="row note-row" :data-id="row.id">
            <button class="row-main" @click="openNote(row)">
              <span class="headline"><span>{{ row.headline }}</span></span>
              <span v-if="!row.reserved && row.preview !== null" class="preview">{{ row.preview }}</span>
              <span class="supporting">
                <!-- «Riservata» è una categoria speciale: sta nella fila delle categorie, prima di quella normale. -->
                <template v-if="row.reserved">
                  <span class="meta reserved"><span class="ms" aria-hidden="true">shield_lock</span>Riservata</span>
                  <span aria-hidden="true">·</span>
                </template>
                <template v-if="row.category">
                  <span class="meta"><CategoryMark :shape="row.category.shape" :color-index="row.category.colorIndex" />{{ row.category.name }}</span>
                  <span aria-hidden="true">·</span>
                </template>
                <span class="meta">{{ row.date }}</span>
              </span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows && filter !== null" icon="filter_list" title="Nessuna nota in questa categoria" />
        <EmptyState v-else-if="rows" icon="sticky_note_2" title="Nessuna nota" text="Scrivi qui brevi osservazioni: restano solo sul telefono." />
      </div>
    </div>
    <Fab label="Nuova nota" @click="newNote" />
  </section>
</template>

<style scoped>
/* La fila del filtro scorre di lato quando i chip non ci stanno */
.filter{flex-wrap:nowrap;overflow-x:auto;margin:0;padding:8px 16px;scrollbar-width:none}
.filter::-webkit-scrollbar{display:none}
.filter .chip{flex:none}
/* L'inizio del testo sotto il titolo, su una riga sola */
.preview{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:400 14px/20px Roboto;color:var(--on-surface-variant)}
/* Una riservata: lo scudo e «Riservata» tra le categorie, nel colore dei testi secondari (spec 1.1 §7.1) */
.chip .special{font-size:18px;color:var(--on-surface-variant)}
</style>
