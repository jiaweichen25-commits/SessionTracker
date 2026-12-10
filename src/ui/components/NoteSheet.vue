<script setup lang="ts">
import { computed, onMounted, shallowRef, useId, useTemplateRef } from 'vue'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'

/** A new note, or an existing one to edit or delete. */
const { noteId, open } = defineProps<{ noteId: string | null; open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const repo = useRepo()
const snackbar = useSnackbar()
const headingId = useId()
const text = shallowRef('')
const field = useTemplateRef<HTMLTextAreaElement>('field')
const heading = computed(() => (noteId ? 'Modifica nota' : 'Nuova nota'))
const canSave = computed(() => text.value.trim().length > 0)

onMounted(async () => {
  if (noteId) {
    const note = (await repo.notes()).find(n => n.id === noteId)
    if (!note) {
      emit('close')
      return
    }
    text.value = note.text
  }
  setTimeout(() => field.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
})

async function save(): Promise<void> {
  const t = text.value.trim()
  if (!t) return
  emit('close')
  if (noteId) await repo.updateNote(noteId, t)
  else await repo.addNote(t)
}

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
