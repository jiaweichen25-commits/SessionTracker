<!--
  Schermata Note: brevi osservazioni, dalla più recente, ognuna con la sua data.
  Si apre dal menù laterale, voce "Note".
  Un tocco su una nota la apre nel pannello per modificarla; il FAB ne crea una nuova.
-->
<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { NoteSummary } from '../../core/model'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useNoteSheet } from '../sheets'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** Note brevi, dalla più recente, ognuna con la sua data; un tocco la apre nel pannello della nota. */
// Prop: `today`, la data di oggi; decide come scrivere la data delle note (con l'anno solo se non è quello in corso).
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
// Il pannello della nota: open(id) apre una nota esistente, open(null) una nuova (dal FAB).
const noteSheet = useNoteSheet()
// Le note; null finché il database non risponde (intanto niente stato vuoto).
const notes = useLiveQuery(() => repo.notes(), null as NoteSummary[] | null)
// Le righe da disegnare: id, testo e data ("mer 9 dic").
const rows = computed(() => notes.value?.map(note => ({ id: note.id, text: note.preview, date: noteDate(note.createdAt, today) })) ?? null)
// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
// Animazione delle righe (useFlip): quando le note cambiano, le righe ([data-id]) scivolano al nuovo posto e quelle nuove compaiono con un lampo.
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
