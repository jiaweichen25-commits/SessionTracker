<!--
  La lista delle voci di una giornata: prima le task da fare, riordinabili con una pressione lunga, poi la sezione "Completate", che si può chiudere.
  La usano DayScreen e, in sola lettura, ArchiveDay. Quando la lista cambia, le righe scivolano al loro posto (FLIP).
-->
<script setup lang="ts">
import { computed, reactive, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import type { DateKey } from '../../core/dates'
import type { EntryView } from '../../core/model'
import { reducedMotion } from '../motion'
import { LONG_PRESS_MS } from '../useDaySwipe'
import { useFlip } from '../useFlip'
import TaskRow from './TaskRow.vue'

/**
 * `readonly`: un giorno archiviato, niente spunte, modifiche o riordino.
 * `entries`: le voci del giorno, da fare e fatte (come le dà repo.dayEntries); `date`: il giorno mostrato; `today`: la data di oggi.
 * Emette `toggle` (spunta o togli la spunta), `open` (apri la task per modificarla) e `reorder` (voce spostata in `toIndex` tra quelle da fare).
 */
const { entries, date, today, readonly = false } = defineProps<{ entries: EntryView[]; date: DateKey; today: DateKey; readonly?: boolean }>()
const emit = defineEmits<{ toggle: [entry: EntryView]; open: [entry: EntryView]; reorder: [entryId: string, toIndex: number] }>()

/** Le righe da fare: una copia locale, così la libreria di trascinamento la riordina subito; poi la risposta del database la conferma. */
const open = shallowRef<EntryView[]>([])
const done = computed(() => entries.filter(e => e.done))
/** Vero quando la sezione "Completate" è chiusa. */
const collapsed = shallowRef(false)
const doneId = useId()
/** Il messaggio quando non resta niente da fare. */
const allDoneText = computed(() => (date === today ? 'Hai finito tutto per oggi.' : 'Tutto fatto in questa giornata.'))
/** Righe spuntate un attimo fa: la casella si riempie e il titolo si barra prima che la riga passi in "Completate". */
const completing = reactive(new Set<string>())

/* A ogni lista nuova dal database si rifà la copia delle righe da fare; le righe spuntate già passate in "Completate" escono da `completing`. */
watch(
  () => entries,
  list => {
    open.value = list.filter(e => !e.done)
    for (const id of completing) if (!open.value.some(e => e.id === id)) completing.delete(id)
  },
  { immediate: true },
)

/** Togliere la spunta è immediato; spuntare aspetta 240 ms, il tempo dell'animazione. Un secondo tocco nel frattempo non fa nulla. */
function tick(entry: EntryView): void {
  if (entry.done) {
    emit('toggle', entry)
    return
  }
  if (completing.has(entry.id)) return
  completing.add(entry.id)
  setTimeout(() => emit('toggle', entry), reducedMotion() ? 0 : 240)
}

/*
 * Il trascinamento (VueDraggable nel template): la riga si solleva dopo LONG_PRESS_MS; se prima il dito si sposta di più
 * di 8 px, è uno scorrimento e non un riordino. La casella (.check) non avvia il trascinamento ma resta toccabile.
 * Con force-fallback la riga sollevata la disegna la libreria, con la classe "lifted"; "row-ghost" nasconde il posto che lascia.
 */
/** Una breve vibrazione quando una riga si solleva per il riordino, dove il telefono la supporta. */
function lifted(): void {
  navigator.vibrate?.(12)
}

/** Fine di un trascinamento: comunica la nuova posizione della voce tra quelle da fare. */
function onUpdate(e: { item: HTMLElement; newDraggableIndex?: number }): void {
  const id = e.item.dataset.id
  if (id && e.newDraggableIndex !== undefined) emit('reorder', id, e.newDraggableIndex)
}

/* Le righe scivolano al nuovo posto e quelle nuove compaiono; non quando cambia il giorno, che ha il suo movimento. */
const root = useTemplateRef<HTMLElement>('root')
// Il giorno mostrato al cambiamento precedente: se è diverso da `date`, il cambiamento è un cambio di giorno.
let shownDate = date
useFlip(root, () => entries, {
  enabled: () => {
    const sameDay = shownDate === date
    shownDate = date
    return sameDay
  },
})
</script>

<template>
  <div ref="root">
    <p v-if="open.length === 0" class="all-done"><span class="ms" aria-hidden="true">done_all</span>{{ allDoneText }}</p>
    <VueDraggable
      v-model="open"
      tag="ul"
      class="list open-list"
      :delay="LONG_PRESS_MS"
      :touch-start-threshold="8"
      :animation="200"
      filter=".check"
      :prevent-on-filter="false"
      :force-fallback="true"
      :disabled="readonly"
      fallback-class="lifted"
      ghost-class="row-ghost"
      @start="lifted"
      @update="onUpdate"
    >
      <TaskRow
        v-for="entry in open"
        :key="entry.id"
        :entry="entry"
        :today="today"
        :completing="completing.has(entry.id)"
        :readonly="readonly"
        @toggle="tick(entry)"
        @open="emit('open', entry)"
      />
    </VueDraggable>
    <template v-if="done.length > 0">
      <div class="divider"></div>
      <button class="sec-head" :aria-expanded="!collapsed" :aria-controls="doneId" @click="collapsed = !collapsed">
        <span class="ms" aria-hidden="true">expand_more</span>Completate ({{ done.length }})
      </button>
      <ul :id="doneId" class="list done-list" :hidden="collapsed">
        <TaskRow v-for="entry in done" :key="entry.id" :entry="entry" :today="today" :readonly="readonly" @toggle="tick(entry)" @open="emit('open', entry)" />
      </ul>
    </template>
  </div>
</template>
