<script setup lang="ts">
import { ref } from 'vue'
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
defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const noteSheet = useNoteSheet()
const notes = useLiveQuery(() => repo.notes(), null as Note[] | null)
const scrolled = ref(false)
const pane = ref<HTMLElement>()
useFlip(pane, notes)
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Note">
    <TopBar title="Note" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="scrolled = ($event.target as HTMLElement).scrollTop > 0">
      <div ref="pane" class="pane">
        <ul v-if="notes && notes.length > 0" class="list">
          <li v-for="note in notes" :key="note.id" class="row note-row" :data-id="note.id">
            <button class="row-main" @click="noteSheet.open(note.id)">
              <span class="headline"><span>{{ note.text }}</span></span>
              <span class="supporting"><span class="meta">{{ noteDate(note.createdAt, today) }}</span></span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="notes" icon="sticky_note_2" title="Nessuna nota" text="Scrivi qui brevi osservazioni: restano solo sul telefono." />
      </div>
    </div>
    <Fab label="Nuova nota" @click="noteSheet.open(null)" />
  </section>
</template>
