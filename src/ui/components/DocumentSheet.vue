<!--
  Il pannello di un PDF, di un'immagine, di un audio o di un video: rinominarlo, metterlo in una categoria della sua sezione o mandarlo nel Cestino.
  Si apre tenendo premuta la sua riga in «Leggere», «Immagini», «Audio» o «Video» (useDocumentSheet) e lo monta App.vue.
  È anche il pannello «Nuova immagine», «Nuovo audio» e «Nuovo video» dell'import (useNewMediaSheet): lì chiede nome e categoria e non scrive niente,
  risponde a chi l'ha aperto. Uno riservato arriva qui solo dopo impronta o PIN (MediaList.vue). Il file vero non si tocca qui: resta nella cartella privata finché il Cestino non si svuota.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useId, useTemplateRef } from 'vue'
import type { DocumentKind } from '../../core/model'
import { useLayers } from '../layers'
import { reducedMotion } from '../motion'
import { usePlayer } from '../player'
import { useRepo } from '../repo'
import { useRelock, useSecureScreen } from '../reserved'
import type { MediaChoice, MediaDraft } from '../sheets'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'
import MediaThumb from './MediaThumb.vue'
import ReservedSwitch from './ReservedSwitch.vue'

/** Uno solo tra `documentId` (si modifica) e `draft` (un file nuovo) non è null. */
const { kind, documentId, draft, open } = defineProps<{
  /** Un PDF, un'immagine, un audio o un video: decide i testi, anche prima che la scheda arrivi dal database. */
  kind: DocumentKind
  /** Il documento da modificare. */
  documentId: string | null
  /** L'immagine, l'audio o il video che si sta importando. */
  draft: MediaDraft | null
  /** Pannello visibile. */
  open: boolean
}>()
const emit = defineEmits<{
  /** Chiede ad App.vue di chiuderlo; con `force` anche i livelli sopra (pannello della categoria), come serve alla regola del minuto. */
  close: [force?: boolean]
  /** «Salva» su un file nuovo: la scelta va a chi importa, e App.vue chiude il pannello, con `force` come sopra. */
  done: [choice: MediaChoice, force?: boolean]
}>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const player = usePlayer()
const headingId = useId()
const categoryLabelId = useId()
const helpId = useId()
const nameInput = useTemplateRef<HTMLInputElement>('nameInput')
const name = shallowRef('')
const category = shallowRef<string | null>(null)
// Un file nuovo dal filtro «Riservata» parte riservato, con le protezioni subito accese; senza blocco schermo lo spegne ReservedSwitch.
const reserved = shallowRef(draft?.reserved ?? false)
/** L'anteprima accanto al titolo, solo per le immagini e i video. */
const thumb = shallowRef<string | null>(null)
/** Vero quando la scheda è arrivata dal database: prima il pannello non accetta input, o un tocco finirebbe sotto i dati che stanno per arrivare. */
const ready = shallowRef(false)
/** Con sopra il pannello della categoria, o prima che la scheda sia arrivata, questo pannello non accetta input. */
const covered = computed(() => layers.isOpen('categorySheet') || !ready.value)
/** Un file nuovo si salva anche senza nome: resta quello del file. */
const canSave = computed(() => draft !== null || name.value.trim().length > 0)
/** I testi di ogni tipo; un PDF si importa senza passare di qui. */
const TEXTS = {
  pdf: { create: '', edit: 'Modifica PDF', deleted: 'PDF eliminato' },
  image: { create: 'Nuova immagine', edit: 'Modifica immagine', deleted: 'Immagine eliminata' },
  audio: { create: 'Nuovo audio', edit: 'Modifica audio', deleted: 'Audio eliminato' },
  video: { create: 'Nuovo video', edit: 'Modifica video', deleted: 'Video eliminato' },
} as const satisfies Record<DocumentKind, unknown>
const heading = computed(() => (draft ? TEXTS[kind].create : TEXTS[kind].edit))

/* Un file nuovo parte con il nome vuoto e il fuoco nel campo; altrimenti carica la scheda e, se è sparita, il pannello si chiude. */
onMounted(async () => {
  if (draft) {
    category.value = draft.categoryId
    thumb.value = draft.thumb
    ready.value = true
    await nextTick()
    setTimeout(() => nameInput.value?.focus({ preventScroll: true }), reducedMotion() ? 0 : 120)
    return
  }
  const doc = documentId ? await repo.getDocument(documentId) : undefined
  if (!doc) {
    emit('close')
    return
  }
  name.value = doc.name
  category.value = doc.categoryId
  reserved.value = doc.reserved
  if ('thumb' in doc) thumb.value = doc.thumb
  ready.value = true
})

// Aperto con «Riservata» accesa: schermo protetto e regola del minuto. Dopo più di un minuto fuori dall'app si salva come con «Salva»,
// se si può (un file nuovo entra), e il pannello si chiude; con il nome vuoto si chiude e basta.
const guarded = (): boolean => open && reserved.value
useSecureScreen(guarded)
useRelock(guarded, () => {
  if (canSave.value) void save(true)
  else emit('close', true)
})

/** Il pannello si chiude subito, poi si scrive; per un file nuovo scrive chi l'ha aperto. `force`: chiude anche i livelli sopra. */
async function save(force = false): Promise<void> {
  if (!canSave.value) return
  if (draft) {
    emit('done', { name: name.value.trim(), categoryId: category.value, reserved: reserved.value }, force)
    return
  }
  if (!documentId) return
  emit('close', force)
  await repo.updateDocument(documentId, { name: name.value.trim(), categoryId: category.value, reserved: reserved.value })
}

/** Elimina senza chiedere: il documento va nel Cestino e la snackbar offre "Annulla". Il file resta finché il Cestino non si svuota. */
async function remove(): Promise<void> {
  if (!documentId) return
  emit('close')
  // Quello in ascolto si ferma prima, e il suo punto torna nella scheda.
  if (kind === 'audio') await player.letGo(repo, documentId)
  snackbar.show(TEXTS[kind].deleted, await repo.deleteDocument(documentId))
}
</script>

<template>
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <div v-if="kind === 'image' || kind === 'video'" class="sheet-head">
      <MediaThumb :thumb="thumb" :icon="kind === 'video' ? 'theaters' : 'image'" />
      <h2 :id="headingId">{{ heading }}</h2>
    </div>
    <h2 v-else :id="headingId">{{ heading }}</h2>
    <label class="field">
      <input ref="nameInput" v-model="name" placeholder=" " autocomplete="off" maxlength="80" :aria-describedby="draft ? helpId : undefined" @keydown.enter.prevent="save()" /><span>Nome</span>
    </label>
    <p v-if="draft" :id="helpId" class="field-help hint">Se lo lasci vuoto resta «{{ draft.fallbackName }}».</p>
    <div :id="categoryLabelId" class="label">Categoria</div>
    <CategoryChips v-model="category" :kind="kind" :labelledby="categoryLabelId" />
    <ReservedSwitch v-model="reserved" :verify="draft !== null" no-lock-text="Imposta un blocco schermo per usare i file riservati" />
    <div v-if="!draft" class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save()">Salva</button>
    </div>
  </BottomSheet>
</template>

<style scoped>
/* L'anteprima accanto al titolo: si vede a quale immagine, o a quale video, si sta dando un nome */
.sheet-head{display:flex;align-items:center;gap:16px;margin:4px 8px 20px}
.sheet-head h2{margin:0}
/* Il nome di uno screenshot può essere lungo e senza spazi */
.field-help{overflow-wrap:anywhere}
</style>
