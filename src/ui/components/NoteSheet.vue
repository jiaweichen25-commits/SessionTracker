<!--
  Il pannello di una nota: scriverne una nuova, oppure modificare o eliminare una esistente.
  Titolo (facoltativo), testo, categoria delle note e «Riservata» (si legge solo con impronta o PIN; spec note-categorie-icone §7.5).
  Si apre dalla schermata Note (useNoteSheet) e lo monta App.vue. Una nota riservata arriva qui solo dopo impronta o PIN.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import type { Note } from '../../core/model'
import { onAppHidden, onAppVisible } from '../../platform/appLifecycle'
import { lockAvailable, setSecureScreen } from '../../platform/deviceLock'
import { useLayers } from '../layers'
import { reducedMotion } from '../motion'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'

/**
 * Una nota nuova, o una esistente da modificare o eliminare.
 * `noteId`: la nota da modificare, null per una nuova; `categoryId`: la categoria di partenza di una nota nuova (il filtro
 * della schermata Note); `reserved`: una nota nuova parte con «Riservata» acceso (il filtro «Riservata»); `open`: pannello visibile. Emette `close` per chiedere ad App.vue di chiuderlo; con `force` App.vue
 * chiude anche i livelli sopra (pannello della categoria, conferma), come serve alla regola del minuto.
 */
const { noteId, categoryId = null, reserved: startReserved = false, open } = defineProps<{
  noteId: string | null
  categoryId?: string | null
  reserved?: boolean
  open: boolean
}>()
const emit = defineEmits<{ close: [force?: boolean] }>()

/** Una nota riservata aperta si richiude se si torna nell'app dopo più di un minuto (spec note-categorie-icone §7.5). */
const RELOCK_MS = 60_000

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const headingId = useId()
const categoryLabelId = useId()
const title = shallowRef('')
const text = shallowRef('')
const noteCategory = shallowRef<string | null>(categoryId)
// Una nota nuova dal filtro «Riservata» parte riservata, con le protezioni subito accese; senza blocco schermo si spegne al caricamento.
const reserved = shallowRef(!noteId && startReserved)
/** Vero dopo un tentativo di accendere «Riservata» su un telefono senza blocco schermo: il motivo compare sotto l'interruttore. */
const noLock = shallowRef(false)
/** La nota com'era caricata; null per una nota nuova. */
const loaded = shallowRef<Note | null>(null)
const field = useTemplateRef<HTMLTextAreaElement>('field')
const heading = computed(() => (noteId ? 'Modifica nota' : 'Nuova nota'))
/** Una nota riservata senza titolo: «Salva» resta spento e sotto il titolo compare il motivo. */
const needsTitle = computed(() => reserved.value && title.value.trim().length === 0)
const canSave = computed(() => text.value.trim().length > 0 && !needsTitle.value)
/** Con sopra il pannello della categoria, questo pannello non accetta input. */
const covered = computed(() => layers.isOpen('categorySheet'))

/* Carica la nota da modificare (se è sparita, il pannello si chiude), poi porta il fuoco nel campo giusto. */
onMounted(async () => {
  if (noteId) {
    const note = await repo.getNote(noteId)
    if (!note) {
      emit('close')
      return
    }
    loaded.value = note
    title.value = note.title
    text.value = note.text
    noteCategory.value = note.categoryId
    reserved.value = note.reserved
  } else if (reserved.value && !(await lockAvailable())) {
    // Come accendere l'interruttore a mano: senza blocco schermo non si può, e sotto compare il motivo.
    reserved.value = false
    noLock.value = true
  }
  // Il fuoco va al testo, come nella v1: il titolo è facoltativo e un pensiero veloce non ne ha bisogno.
  // Aspetta che il pannello sia comparso (prima è inert e non lo accetta); con le animazioni, un attimo dopo l'inizio della salita.
  setTimeout(() => field.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
})

// Schermo protetto (niente screenshot, anteprima coperta tra le app recenti) mentre il pannello è aperto con «Riservata» accesa.
const secure = computed(() => open && reserved.value)
watch(secure, on => void setSecureScreen(on))
onUnmounted(() => {
  if (secure.value) void setSecureScreen(false)
})

// La regola del minuto: con «Riservata» accesa si ricorda quando l'app va in secondo piano. Al ritorno, entro un minuto
// non succede niente (es. si è incollata una password in un'altra app); dopo, la nota si salva come con «Salva», se si può,
// e il pannello si chiude. Se non si può salvare (testo vuoto, titolo mancante) si chiude e basta.
let hiddenAt: number | null = null
const offHidden = onAppHidden(() => {
  if (reserved.value) hiddenAt = Date.now()
})
const offVisible = onAppVisible(() => {
  if (hiddenAt === null) return
  const away = Date.now() - hiddenAt
  hiddenAt = null
  if (!open || !reserved.value || away <= RELOCK_MS) return
  if (canSave.value) void save(true)
  else emit('close', true)
})
onUnmounted(() => {
  offHidden()
  offVisible()
})

/** Accendere «Riservata» vuole un blocco schermo sul telefono (impronta o PIN servono ad aprirla); spegnerla si può sempre. */
async function toggleReserved(): Promise<void> {
  if (reserved.value) {
    reserved.value = false
    return
  }
  noLock.value = !(await lockAvailable())
  if (!noLock.value) reserved.value = true
}

/** Il pannello si chiude subito, poi si scrive: una nota nuova o quella aggiornata. `force`: chiude anche i livelli sopra. */
async function save(force = false): Promise<void> {
  if (!canSave.value) return
  const input = { title: title.value.trim(), text: text.value.trim(), categoryId: noteCategory.value, reserved: reserved.value }
  emit('close', force)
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
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
    <label class="field">
      <input v-model="title" placeholder=" " autocomplete="off" maxlength="80" /><span>Titolo</span>
    </label>
    <p v-if="needsTitle" class="field-help">Serve un titolo per le note riservate</p>
    <label class="field">
      <textarea ref="field" v-model="text" placeholder=" " rows="4" maxlength="2000"></textarea><span>Nota</span>
    </label>
    <div :id="categoryLabelId" class="label">Categoria</div>
    <CategoryChips v-model="noteCategory" kind="note" :labelledby="categoryLabelId" />
    <button class="switch-row" role="switch" :aria-checked="reserved" @click="toggleReserved">
      Riservata<span class="switch" aria-hidden="true"><span class="thumb"></span></span>
    </button>
    <p v-if="noLock" class="field-help switch-help">Imposta un blocco schermo per usare le note riservate</p>
    <div v-if="noteId" class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save()">Salva</button>
    </div>
  </BottomSheet>
</template>
