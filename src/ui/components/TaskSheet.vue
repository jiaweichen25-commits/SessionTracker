<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import { type DateKey, dayTitle } from '../../core/dates'
import type { Undo } from '../../core/model'
import { useLayers } from '../layers'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'
import DatePickerDialog from './DatePickerDialog.vue'
import DueChips from './DueChips.vue'

/** New task or edit, for a day or for "Più avanti". The app keeps it mounted while it slides away. */
const props = defineProps<{
  mode: 'new' | 'edit'
  dest: 'day' | 'later'
  date: DateKey
  taskId: string | null
  today: DateKey
  open: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const headingId = useId()
const categoryLabelId = useId()
const dueLabelId = useId()

const title = ref('')
const categoryId = ref<string | null>(null)
const due = ref<DateKey | null>(null)
const input = ref<HTMLInputElement>()

const heading = computed(() => {
  if (props.mode === 'edit') return 'Modifica task'
  if (props.dest === 'later') return 'Nuova task in Più avanti'
  return props.date === props.today ? 'Nuova task' : `Nuova task per ${dayTitle(props.date, props.today).toLowerCase()}`
})
const canSave = computed(() => title.value.trim().length > 0)

/** The date picker is this sheet's dialog only while this sheet opened it. */
const picking = ref(false)
const pickerOpen = computed(() => picking.value && layers.isOpen('dialog'))
watch(pickerOpen, open => {
  if (!open) picking.value = false
})
function pickDate(): void {
  picking.value = true
  layers.open('dialog')
}

onMounted(async () => {
  if (props.mode === 'edit' && props.taskId) {
    const task = await repo.getTask(props.taskId)
    if (!task) {
      emit('close')
      return
    }
    title.value = task.title
    categoryId.value = task.categoryId
    due.value = task.due
  }
  await nextTick()
  setTimeout(() => input.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
})

async function save(): Promise<void> {
  const t = title.value.trim()
  if (!t) return
  const data = { title: t, categoryId: categoryId.value, due: due.value }
  emit('close')
  if (props.mode === 'edit' && props.taskId) await repo.updateTask(props.taskId, data)
  else await repo.addTask(data, props.dest === 'later' ? 'later' : { day: props.date })
}

/** Actions on an existing task: each one closes the sheet and offers Annulla. */
async function act(kind: 'later' | 'today' | 'delete'): Promise<void> {
  const id = props.taskId
  if (!id) return
  emit('close')
  const [text, undo]: [string, Undo] =
    kind === 'later'
      ? ['Spostata in Più avanti', await repo.moveToLater(id, props.date)]
      : kind === 'today'
        ? ['Portata in oggi', await repo.bringToday(id)]
        : ['Task eliminata', await repo.deleteTask(id, props.dest === 'later' ? null : props.date)]
  snackbar.show(text, undo)
}
</script>

<template>
  <BottomSheet :open="open" :covered="pickerOpen" :labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
    <label class="field">
      <input ref="input" v-model="title" placeholder=" " autocomplete="off" maxlength="120" @keydown.enter.prevent="save" /><span>Titolo</span>
    </label>
    <div :id="categoryLabelId" class="label">Categoria</div>
    <CategoryChips v-model="categoryId" :labelledby="categoryLabelId" />
    <div :id="dueLabelId" class="label">Scadenza</div>
    <DueChips v-model="due" :today="today" :labelledby="dueLabelId" @pick="pickDate" />
    <div v-if="mode === 'edit'" class="sheet-acts">
      <button v-if="dest === 'later'" class="act" @click="act('today')"><span class="ms" aria-hidden="true">today</span>Porta in oggi</button>
      <button v-else class="act" @click="act('later')"><span class="ms" aria-hidden="true">event_upcoming</span>Rimanda a Più avanti</button>
      <button class="act danger" @click="act('delete')"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save">Salva</button>
    </div>
  </BottomSheet>
  <DatePickerDialog v-model="due" :today="today" :open="pickerOpen" />
</template>
