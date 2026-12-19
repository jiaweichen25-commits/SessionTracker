<!--
  Il pannello di un PDF: rinominarlo, metterlo in una categoria dei media o mandarlo nel Cestino.
  Si apre tenendo premuta la sua riga nella schermata «Leggere» (useDocumentSheet) e lo monta App.vue.
  Il file vero non si tocca qui: resta nella cartella privata finché il Cestino non si svuota (spec §7.7).
-->
<script setup lang="ts">
import { computed, onMounted, shallowRef, useId } from 'vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import BottomSheet from './BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'

/** `documentId`: il PDF da modificare; `open`: pannello visibile. Emette `close` per chiedere ad App.vue di chiuderlo. */
const { documentId, open } = defineProps<{ documentId: string; open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const headingId = useId()
const categoryLabelId = useId()
const name = shallowRef('')
const category = shallowRef<string | null>(null)
/** Vero quando la scheda è arrivata dal database: prima il pannello non accetta input, o un tocco finirebbe sotto i dati che stanno per arrivare. */
const ready = shallowRef(false)
/** Con sopra il pannello della categoria, o prima che la scheda sia arrivata, questo pannello non accetta input. */
const covered = computed(() => layers.isOpen('categorySheet') || !ready.value)
const canSave = computed(() => name.value.trim().length > 0)

/* Carica la scheda del PDF; se è sparita, il pannello si chiude. */
onMounted(async () => {
  const doc = await repo.getDocument(documentId)
  if (!doc) {
    emit('close')
    return
  }
  name.value = doc.name
  category.value = doc.categoryId
  ready.value = true
})

/** Il pannello si chiude subito, poi si scrive. */
async function save(): Promise<void> {
  if (!canSave.value) return
  emit('close')
  await repo.updateDocument(documentId, { name: name.value.trim(), categoryId: category.value })
}

/** Elimina senza chiedere: il PDF va nel Cestino e la snackbar offre "Annulla". Il file resta finché il Cestino non si svuota. */
async function remove(): Promise<void> {
  emit('close')
  snackbar.show('PDF eliminato', await repo.deleteDocument(documentId))
}
</script>

<template>
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <h2 :id="headingId">Modifica PDF</h2>
    <label class="field">
      <input v-model="name" placeholder=" " autocomplete="off" maxlength="80" @keydown.enter.prevent="save" /><span>Nome</span>
    </label>
    <div :id="categoryLabelId" class="label">Categoria</div>
    <CategoryChips v-model="category" kind="media" :labelledby="categoryLabelId" />
    <div class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save">Salva</button>
    </div>
  </BottomSheet>
</template>
