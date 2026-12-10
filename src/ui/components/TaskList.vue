<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import type { DateKey } from '../../core/dates'
import type { EntryView } from '../../core/model'
import { reducedMotion } from '../motion'
import { useFlip } from '../useFlip'
import { LONG_PRESS_MS } from '../useDaySwipe'
import TaskRow from './TaskRow.vue'

/** `readonly`: an archived day — no ticking, editing or reordering. */
const props = defineProps<{ entries: EntryView[]; date: DateKey; today: DateKey; readonly?: boolean }>()
const emit = defineEmits<{ toggle: [entry: EntryView]; open: [entry: EntryView]; reorder: [entryId: string, toIndex: number] }>()

/** The open rows, a local copy so the drag library can reorder it at once; the database answer then confirms it. */
const open = ref<EntryView[]>([])
const done = computed(() => props.entries.filter(e => e.done))
const collapsed = ref(false)
const doneId = useId()
/** Rows ticked a moment ago: the box fills and the title strikes through before the row moves to "Completate". */
const completing = ref(new Set<string>())

watch(
  () => props.entries,
  entries => {
    open.value = entries.filter(e => !e.done)
    for (const id of completing.value) if (!open.value.some(e => e.id === id)) completing.value.delete(id)
  },
  { immediate: true },
)

function tick(entry: EntryView): void {
  if (entry.done) {
    emit('toggle', entry)
    return
  }
  if (completing.value.has(entry.id)) return
  completing.value.add(entry.id)
  setTimeout(() => emit('toggle', entry), reducedMotion() ? 0 : 240)
}

/** A short buzz when a row lifts for reordering, where the phone supports it. */
function lifted(): void {
  navigator.vibrate?.(12)
}

function onUpdate(e: { item: HTMLElement; newDraggableIndex?: number }): void {
  const id = e.item.dataset.id
  if (id && e.newDraggableIndex !== undefined) emit('reorder', id, e.newDraggableIndex)
}

/* Rows slide to their new place and new rows fade in; not on a change of day, which has its own motion. */
const root = ref<HTMLElement>()
let shownDate = props.date
useFlip(root, () => props.entries, {
  enabled: () => {
    const sameDay = shownDate === props.date
    shownDate = props.date
    return sameDay
  },
})
</script>

<template>
  <div ref="root">
    <p v-if="open.length === 0" class="all-done">
      <span class="ms" aria-hidden="true">done_all</span>{{ date === today ? 'Hai finito tutto per oggi.' : 'Tutto fatto in questa giornata.' }}
    </p>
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
