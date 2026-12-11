<!--
  Schermata Giornata, quella principale: si vede all'avvio e resta sotto tutti gli altri livelli; dal menù laterale ci si torna con la voce "Giornata".
  In alto tre tab con gli ultimi tre giorni, oggi compreso: si cambia giorno toccando una tab o scorrendo col dito.
  Sotto, le voci del giorno scelto (da fare e Completate) o uno stato vuoto; il FAB "+" aggiunge una task a quel giorno.
-->
<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue'
import { type DateKey, dayTitle, lastThreeDays, longDate, tabLabel } from '../../core/dates'
import type { EntryView } from '../../core/model'
import DayTabs from '../components/DayTabs.vue'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TaskList from '../components/TaskList.vue'
import ThemeButton from '../components/ThemeButton.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { EMPHASIZED, play } from '../motion'
import { useRepo } from '../repo'
import { useTaskSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useDaySwipe } from '../useDaySwipe'
import { useLiveQuery } from '../useLiveQuery'

/** L'app dà a questa schermata `today` come key, così a mezzanotte riparte da capo sui tre giorni nuovi. */
// Prop: `today`, la data di oggi; `badge`, vero se una task di Più avanti scade entro 7 giorni o è scaduta (accende il pallino sul pulsante del menù).
const { today, badge } = defineProps<{ today: DateKey; badge: boolean }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

/* Letti una volta sola: un giorno nuovo monta una schermata nuova (vedi la key in App.vue). */
const days = lastThreeDays(today)
const tabLabels = days.map(d => tabLabel(d))
// Indice della tab scelta: 0 è l'altro ieri, 2 è oggi (si parte da oggi).
const selected = shallowRef(2)
const date = computed(() => days[selected.value])
const isToday = computed(() => date.value === today)
const title = computed(() => dayTitle(date.value))
const fabLabel = computed(() => (isToday.value ? 'Nuova task' : `Nuova task per ${title.value.toLowerCase()}`))
/** Tiene caricati tutti e tre i giorni, così un cambio di giorno si disegna subito. */
const lists = useLiveQuery(() => Promise.all(days.map(d => repo.dayEntries(d))), null as EntryView[][] | null)
// Le voci del giorno scelto; null finché il database non risponde (intanto non si disegna nulla, nemmeno lo stato vuoto).
const entries = computed(() => lists.value?.[selected.value] ?? null)
// Id che lega le tab all'area del giorno sotto di esse (role="tabpanel"), per l'accessibilità.
const panelId = useId()

// `content` è l'area che scorre e riceve lo scorrimento laterale; `pane` è la pagina al suo interno, quella che si sposta e si anima.
const content = useTemplateRef<HTMLElement>('content')
const pane = useTemplateRef<HTMLElement>('pane')
// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)

function onScroll(): void {
  scrolled.value = (content.value?.scrollTop ?? 0) > 0
}

/** Il giorno nuovo si disegna subito e poi entra scivolando; non c'è una fase di uscita da aspettare. */
function select(i: number): void {
  if (i === selected.value || i < 0 || i >= days.length) return
  // 1 se si va verso oggi, -1 se si torna indietro.
  const dir = i > selected.value ? 1 : -1
  selected.value = i
  if (content.value) content.value.scrollTop = 0
  scrolled.value = false
  // Dopo il nuovo disegno la pagina entra in 220 ms: da destra se si va verso oggi, da sinistra se si torna indietro.
  void nextTick(() =>
    play(pane.value, [{ opacity: 0, transform: `translateX(${dir * 32}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EMPHASIZED }),
  )
}

// Scorrere col dito sulla lista cambia giorno: `dir` vale 1 per il giorno dopo, -1 per quello prima. `offset` è quanto si è spostato il dito.
const { offset } = useDaySwipe(content, dir => select(selected.value + dir))
/** La pagina segue il dito, con più resistenza dove non c'è un giorno in cui andare. */
const paneStyle = computed(() => {
  // Senza trascinamento nessuno stile: la transizione CSS di .day-pane riporta la pagina al suo posto.
  if (!offset.value) return undefined
  const edge = (offset.value > 0 && selected.value === 0) || (offset.value < 0 && selected.value === days.length - 1)
  // Durante il trascinamento niente transizione, così la pagina resta attaccata al dito.
  return { transform: `translateX(${offset.value * (edge ? 0.12 : 0.35)}px)`, transition: 'none' }
})

/** Spuntare una task in un giorno passato la toglie anche dai giorni dopo in cui era stata riportata: lo dice la snackbar, con Annulla. */
async function toggle(entry: EntryView): Promise<void> {
  const done = !entry.done
  // Le liste dei giorni che vengono dopo quello della voce, tra le tre tab.
  const later = lists.value?.slice(days.indexOf(entry.date) + 1) ?? []
  // Vero se si spunta e la stessa task è ancora da fare in un giorno dopo, cioè era stata riportata.
  const touchesLaterDays = done && later.some(list => list.some(e => e.taskId === entry.taskId && !e.done))
  const undo = await repo.setDone(entry.id, done)
  // longDate dà "martedì 8 dicembre": nel messaggio va solo il nome del giorno.
  if (touchesLaterDays) snackbar.show(`Fatta ${longDate(entry.date).split(' ')[0]}: tolta dai giorni dopo`, undo)
}

// Il FAB: nuova task nel giorno della tab scelta.
function newTask(): void {
  sheet.open({ mode: 'new', dest: 'day', date: date.value, taskId: null })
}

// Un tocco su una riga apre il pannello Modifica task.
function edit(entry: EntryView): void {
  sheet.open({ mode: 'edit', dest: 'day', date: date.value, taskId: entry.taskId })
}

// Fine di un trascinamento nella lista: la voce passa alla posizione `toIndex` tra le da fare del giorno.
function reorder(entryId: string, toIndex: number): void {
  void repo.reorder(date.value, entryId, toIndex)
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Giornata">
    <TopBar :title="title" :badge="badge" @nav="layers.open('drawer')"><ThemeButton /></TopBar>
    <DayTabs :labels="tabLabels" :selected="selected" :panel-id="panelId" @select="select" />
    <div :id="panelId" ref="content" class="content" role="tabpanel" @scroll="onScroll">
      <div ref="pane" class="pane day-pane" :style="paneStyle">
        <template v-if="entries">
          <EmptyState
            v-if="entries.length === 0 && isToday"
            icon="task_alt"
            title="Niente da fare per oggi"
            text="Tocca + per aggiungere una task. Quelle che non finisci passano da sole al giorno dopo."
          />
          <EmptyState
            v-else-if="entries.length === 0"
            icon="event_busy"
            title="Nessuna task in questa giornata"
            text="Se quel giorno hai fatto qualcosa senza segnarlo, aggiungilo con +."
          />
          <TaskList v-else :entries="entries" :date="date" :today="today" @toggle="toggle" @open="edit" @reorder="reorder" />
        </template>
      </div>
    </div>
    <Fab :label="fabLabel" @click="newTask" />
  </section>
</template>
