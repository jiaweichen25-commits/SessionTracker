<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { Note } from '../../core/model'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useNoteSheet } from '../sheets'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** Short notes, newest first, each with its date; a tap opens it in the note sheet. */
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const noteSheet = useNoteSheet()
const notes = useLiveQuery(() => repo.notes(), null as Note[] | null)
const rows = computed(() => notes.value?.map(note => ({ id: note.id, text: note.text, date: noteDate(note.createdAt, today) })) ?? null)
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
useFlip(pane, rows)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Note">
    <TopBar title="Note" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="onScroll">
      <div ref="pane" class="pane">
        <ul v-if="rows && rows.length > 0" class="list">
          <li v-for="row in rows" :key="row.id" class="row note-row" :data-id="row.id">
            <button class="row-main" @click="noteSheet.open(row.id)">
              <span class="headline"><span>{{ row.text }}</span></span>
              <span class="supporting"><span class="meta">{{ row.date }}</span></span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows" icon="sticky_note_2" title="Nessuna nota" text="Scrivi qui brevi osservazioni: restano solo sul telefono." />
      </div>
    </div>
    <Fab label="Nuova nota" @click="noteSheet.open(null)" />
  </section>
</template>
