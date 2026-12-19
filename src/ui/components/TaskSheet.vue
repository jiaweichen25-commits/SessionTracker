<!--
  Il pannello di una task: crearla o modificarla (titolo, categoria, scadenza, «Importante»), spostarla tra giornata e Più avanti, eliminarla.
  Accendere «Importante» chiede il permesso delle notifiche e, la prima volta, propone di autorizzare «Non disturbare».
  Si apre da DayScreen e LaterScreen (useTaskSheet) e lo monta App.vue.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { type DateKey, dayTitle } from '../../core/dates'
import type { Undo } from '../../core/model'
import { dndAllowed, notificationsAllowed, openDndSettings, requestNotifications } from '../../platform/reminders'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'
import DatePickerDialog from './DatePickerDialog.vue'
import DueChips from './DueChips.vue'
import LaterIcon from './LaterIcon.vue'

/**
 * Task nuova o modifica, per un giorno o per "Più avanti". App.vue tiene montato il pannello mentre scende.
 * `mode`, `dest`, `date`, `taskId`: la richiesta di apertura (vedi SheetRequest in sheets.ts); `today`: la data di oggi;
 * `open`: pannello visibile. Emette `close` per chiedere ad App.vue di chiuderlo.
 */
const { mode, dest, date, taskId, today, open } = defineProps<{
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

const title = shallowRef('')
const categoryId = shallowRef<string | null>(null)
const due = shallowRef<DateKey | null>(null)
/** «Importante»: la task ha un avviso il giorno prima della scadenza. */
const important = shallowRef(false)
/** Le notifiche dell'app sono spente: «Importante» resta acceso, ma l'avviso non arriverebbe. */
const notificationsOff = shallowRef(false)
const confirm = useConfirm()
const titleInput = useTemplateRef<HTMLInputElement>('titleInput')

/** "Nuova task", "Nuova task per martedì 8", "Nuova task in Più avanti" o "Modifica task". */
const heading = computed(() => {
  if (mode === 'edit') return 'Modifica task'
  if (dest === 'later') return 'Nuova task in Più avanti'
  return date === today ? 'Nuova task' : `Nuova task per ${dayTitle(date).toLowerCase()}`
})
const canSave = computed(() => title.value.trim().length > 0)

/** Il selettore di data è il dialog di questo pannello solo mentre l'ha aperto lui (il livello 'dialog' serve anche alla conferma). */
const picking = shallowRef(false)
const pickerOpen = computed(() => picking.value && layers.isOpen('dialog'))
watch(pickerOpen, isOpen => {
  if (!isOpen) picking.value = false
})
/** Con sopra il selettore di data o il pannello della categoria, questo pannello non accetta input. */
const covered = computed(() => pickerOpen.value || layers.isOpen('categorySheet'))
function pickDate(): void {
  picking.value = true
  layers.open('dialog')
}

/* In modifica carica la task (se è sparita, il pannello si chiude); poi il fuoco va al titolo, quando il pannello è comparso. */
onMounted(async () => {
  if (mode === 'edit' && taskId) {
    const task = await repo.getTask(taskId)
    if (!task) {
      emit('close')
      return
    }
    title.value = task.title
    categoryId.value = task.categoryId
    due.value = task.due
    important.value = task.important
    if (task.important) notificationsOff.value = !(await notificationsAllowed())
  }
  await nextTick()
  setTimeout(() => titleInput.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
})

/** Il testo del dialog che propone di autorizzare «Non disturbare» (spec 1.1 §7.5). */
const DND_TEXT = "Per ricevere l'avviso anche con Non disturbare, autorizza SessionTracker nelle Impostazioni di Android."

/**
 * Accende o spegne «Importante». All'accensione: il permesso delle notifiche (chiesto se manca; se l'utente lo nega
 * l'interruttore resta acceso e compare «Notifiche spente»); poi, una volta sola e solo con le notifiche concesse,
 * il dialog che propone di autorizzare «Non disturbare», se non è già autorizzato.
 */
async function toggleImportant(): Promise<void> {
  important.value = !important.value
  if (!important.value) return
  const allowed = (await notificationsAllowed()) || (await requestNotifications())
  notificationsOff.value = !allowed
  if (!allowed || (await repo.getSetting('dndPromptShown', false)) || (await dndAllowed())) return
  // Segnato prima di chiedere: un secondo tocco mentre il dialog è aperto non lo ripropone.
  await repo.setSetting('dndPromptShown', true)
  if (await confirm.ask(DND_TEXT, 'Apri Impostazioni', 'Non ora')) await openDndSettings()
}

/** Il pannello si chiude subito, poi si scrive; una task nuova va nel giorno del pannello o in Più avanti. */
async function save(): Promise<void> {
  const t = title.value.trim()
  if (!t) return
  const data = { title: t, categoryId: categoryId.value, due: due.value, important: important.value }
  emit('close')
  if (mode === 'edit' && taskId) await repo.updateTask(taskId, data)
  else await repo.addTask(data, dest === 'later' ? 'later' : { day: date })
}

/** Azioni su una task esistente: ognuna chiude il pannello e offre Annulla. */
async function act(kind: 'later' | 'today' | 'delete'): Promise<void> {
  if (!taskId) return
  emit('close')
  const [text, undo]: [string, Undo] =
    kind === 'later'
      ? ['Spostata in Più avanti', await repo.moveToLater(taskId, date)]
      : kind === 'today'
        ? ['Portata in oggi', await repo.bringToday(taskId)]
        : ['Task eliminata', await repo.deleteTask(taskId, dest === 'later' ? null : date)]
  snackbar.show(text, undo)
}
</script>

<template>
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
    <label class="field">
      <input ref="titleInput" v-model="title" placeholder=" " autocomplete="off" maxlength="120" @keydown.enter.prevent="save" /><span>Titolo</span>
    </label>
    <div :id="categoryLabelId" class="label">Categoria</div>
    <CategoryChips v-model="categoryId" kind="task" :labelledby="categoryLabelId" />
    <div :id="dueLabelId" class="label">Scadenza</div>
    <DueChips v-model="due" :today="today" :labelledby="dueLabelId" @pick="pickDate" />
    <button class="switch-row" role="switch" :aria-checked="important" @click="toggleImportant">
      Importante<span class="switch" aria-hidden="true"><span class="thumb"></span></span>
    </button>
    <p v-if="important && !due" class="field-help switch-help hint">Aggiungi una scadenza per ricevere l'avviso</p>
    <p v-if="important && notificationsOff" class="field-help switch-help">Notifiche spente: attivale per ricevere l'avviso</p>
    <div v-if="mode === 'edit'" class="sheet-acts">
      <button v-if="dest === 'later'" class="act" @click="act('today')"><span class="ms" aria-hidden="true">task_alt</span>Porta in oggi</button>
      <button v-else class="act" @click="act('later')"><LaterIcon />Rimanda a Più avanti</button>
      <button class="act danger" @click="act('delete')"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save">Salva</button>
    </div>
  </BottomSheet>
  <DatePickerDialog v-model="due" :today="today" :open="pickerOpen" />
</template>
