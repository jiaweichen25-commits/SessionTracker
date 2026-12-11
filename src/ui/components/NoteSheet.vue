<!--
  Il pannello di una nota: scriverne una nuova, oppure modificare o eliminare una esistente.
  Si apre dalla schermata Note (useNoteSheet) e lo monta App.vue.
-->
<script setup lang="ts">
import { computed, onMounted, shallowRef, useId, useTemplateRef } from 'vue'
import type { Note } from '../../core/model'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'

/**
 * Una nota nuova, o una esistente da modificare o eliminare.
 * `noteId`: la nota da modificare, null per una nuova; `open`: pannello visibile. Emette `close` per chiedere ad App.vue di chiuderlo.
 */
const { noteId, open } = defineProps<{ noteId: string | null; open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const repo = useRepo()
const snackbar = useSnackbar()
const headingId = useId()
const text = shallowRef('')
/** La nota com'era caricata: salvando una nota esistente si riscrivono i suoi campi, con il testo nuovo. */
const loaded = shallowRef<Note | null>(null)
const field = useTemplateRef<HTMLTextAreaElement>('field')
const heading = computed(() => (noteId ? 'Modifica nota' : 'Nuova nota'))
const canSave = computed(() => text.value.trim().length > 0)

/* Carica il testo della nota da modificare (se è sparita, il pannello si chiude), poi porta il fuoco nel campo. */
onMounted(async () => {
  if (noteId) {
    const note = await repo.getNote(noteId)
    if (!note) {
      emit('close')
      return
    }
    loaded.value = note
    text.value = note.text
  }
  // Il fuoco aspetta che il pannello sia comparso (prima è inert e non lo accetta); con le animazioni, un attimo dopo l'inizio della salita.
  setTimeout(() => field.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
})

/** Il pannello si chiude subito, poi si scrive: una nota nuova o il testo aggiornato. */
async function save(): Promise<void> {
  const t = text.value.trim()
  if (!t) return
  emit('close')
  const base = loaded.value ?? { title: '', categoryId: null, reserved: false }
  const input = { title: base.title, text: t, categoryId: base.categoryId, reserved: base.reserved }
  if (noteId) await repo.updateNote(noteId, input)
  else await repo.addNote(input)
}

/** Elimina senza chiedere: la nota va nel Cestino e la snackbar offre "Annulla". */
async function remove(): Promise<void> {
  if (!noteId) return
  emit('close')
  snackbar.show('Nota eliminata', await repo.deleteNote(noteId))
}
</script>

<template>
  <BottomSheet :open="open" :labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
    <label class="field">
      <textarea ref="field" v-model="text" placeholder=" " rows="4" maxlength="2000"></textarea><span>Nota</span>
    </label>
    <div v-if="noteId" class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save">Salva</button>
    </div>
  </BottomSheet>
</template>
