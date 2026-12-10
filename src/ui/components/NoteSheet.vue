<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'

/** A new note, or an existing one to edit or delete. */
const props = defineProps<{ noteId: string | null; open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const repo = useRepo()
const snackbar = useSnackbar()
const headingId = useId()
const text = ref('')
const field = ref<HTMLTextAreaElement>()
const canSave = computed(() => text.value.trim().length > 0)

onMounted(async () => {
  if (props.noteId) {
    const note = (await repo.notes()).find(n => n.id === props.noteId)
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
  if (props.noteId) await repo.updateNote(props.noteId, t)
  else await repo.addNote(t)
}

async function remove(): Promise<void> {
  if (!props.noteId) return
  emit('close')
  snackbar.show('Nota eliminata', await repo.deleteNote(props.noteId))
}
</script>

<template>
  <BottomSheet :open="open" :labelledby="headingId">
    <h2 :id="headingId">{{ noteId ? 'Modifica nota' : 'Nuova nota' }}</h2>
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
