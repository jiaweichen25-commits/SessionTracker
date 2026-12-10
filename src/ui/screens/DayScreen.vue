<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue'
import { type DateKey, dayTitle, lastThreeDays, longDate, tabLabel } from '../../core/dates'
import type { EntryView } from '../../core/model'
import DayTabs from '../components/DayTabs.vue'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TaskList from '../components/TaskList.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { EMPHASIZED, play } from '../motion'
import { useRepo } from '../repo'
import { useTaskSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useDaySwipe } from '../useDaySwipe'
import { useLiveQuery } from '../useLiveQuery'

/** The app keys this screen by `today`, so at midnight it starts over on the new three days. */
const { today, badge } = defineProps<{ today: DateKey; badge: boolean }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

/* Read once: a new day mounts a new screen (see the key in App.vue). */
const days = lastThreeDays(today)
const tabLabels = days.map(d => tabLabel(d, today))
const selected = shallowRef(2)
const date = computed(() => days[selected.value])
const isToday = computed(() => date.value === today)
const title = computed(() => dayTitle(date.value, today))
const fabLabel = computed(() => (isToday.value ? 'Nuova task' : `Nuova task per ${title.value.toLowerCase()}`))
/** All three days are kept loaded, so a change of day draws at once. */
const lists = useLiveQuery(() => Promise.all(days.map(d => repo.dayEntries(d))), null as EntryView[][] | null)
const entries = computed(() => lists.value?.[selected.value] ?? null)
const panelId = useId()

const content = useTemplateRef<HTMLElement>('content')
const pane = useTemplateRef<HTMLElement>('pane')
const scrolled = shallowRef(false)

function onScroll(): void {
  scrolled.value = (content.value?.scrollTop ?? 0) > 0
}

/** The new day is drawn at once and then slides in; there is no exit phase to wait for. */
function select(i: number): void {
  if (i === selected.value || i < 0 || i >= days.length) return
  const dir = i > selected.value ? 1 : -1
  selected.value = i
  if (content.value) content.value.scrollTop = 0
  scrolled.value = false
  void nextTick(() =>
    play(pane.value, [{ opacity: 0, transform: `translateX(${dir * 32}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EMPHASIZED }),
  )
}

const { offset } = useDaySwipe(content, dir => select(selected.value + dir))
/** The page follows the finger, with more resistance where there is no day to go to. */
const paneStyle = computed(() => {
  if (!offset.value) return undefined
  const edge = (offset.value > 0 && selected.value === 0) || (offset.value < 0 && selected.value === days.length - 1)
  return { transform: `translateX(${offset.value * (edge ? 0.12 : 0.35)}px)`, transition: 'none' }
})

/** Ticking on a past day also takes the task off the later days it was carried to: say so, with Annulla. */
async function toggle(entry: EntryView): Promise<void> {
  const done = !entry.done
  const later = lists.value?.slice(days.indexOf(entry.date) + 1) ?? []
  const touchesLaterDays = done && later.some(list => list.some(e => e.taskId === entry.taskId && !e.done))
  const undo = await repo.setDone(entry.id, done)
  if (touchesLaterDays) snackbar.show(`Fatta ${longDate(entry.date).split(' ')[0]}: tolta dai giorni dopo`, undo)
}

function newTask(): void {
  sheet.open({ mode: 'new', dest: 'day', date: date.value, taskId: null })
}

function edit(entry: EntryView): void {
  sheet.open({ mode: 'edit', dest: 'day', date: date.value, taskId: entry.taskId })
}

function reorder(entryId: string, toIndex: number): void {
  void repo.reorder(date.value, entryId, toIndex)
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Giornata">
    <TopBar :title="title" :badge="badge" @nav="layers.open('drawer')" />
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
