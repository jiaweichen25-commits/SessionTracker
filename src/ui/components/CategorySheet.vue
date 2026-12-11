<!--
  Il pannello per modificare una categoria: nome, colore ed eliminazione.
  Si apre dalle Impostazioni (useCategorySheet) e lo monta App.vue.
-->
<script setup lang="ts">
import { computed, onMounted, shallowRef, useId } from 'vue'
import type { ColorIndex } from '../../core/model'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import BottomSheet from './BottomSheet.vue'

/**
 * Rinomina una categoria, cambiane il colore o eliminala (le sue task restano, senza categoria).
 * `categoryId`: la categoria da modificare; `open`: pannello visibile. Emette `close` per chiedere ad App.vue di chiuderlo.
 */
const { categoryId, open } = defineProps<{ categoryId: string; open: boolean }>()
const emit = defineEmits<{ close: [] }>()

/** Gli otto colori delle categorie, ognuno con il nome che legge lo screen reader. */
const COLORS: ReadonlyArray<[ColorIndex, string]> = [
  [1, 'Verde'], [2, 'Blu'], [3, 'Arancione'], [4, 'Verde acqua'], [5, 'Rosa'], [6, 'Ocra'], [7, 'Indaco'], [8, 'Marrone'],
]

const repo = useRepo()
const layers = useLayers()
const confirm = useConfirm()
const headingId = useId()
const colorLabelId = useId()

const name = shallowRef('')
const color = shallowRef<ColorIndex>(1)
/** La categoria com'è salvata, per scrivere solo quello che cambia e per nominarla nella conferma. */
const saved = shallowRef<{ name: string; color: ColorIndex } | null>(null)
const canSave = computed(() => name.value.trim().length > 0)
/** Vero mentre sopra il pannello c'è il dialog di conferma. */
const covered = computed(() => layers.isOpen('dialog'))
const swatches = computed(() =>
  COLORS.map(([index, label]) => ({ index, label, selected: color.value === index, style: { '--c': `var(--cat-${index})` } })),
)

/* All'apertura carica la categoria; se nel frattempo è sparita, il pannello si chiude. */
onMounted(async () => {
  const category = (await repo.categories('task')).find(c => c.id === categoryId)
  if (!category) {
    emit('close')
    return
  }
  name.value = category.name
  color.value = category.colorIndex
  saved.value = { name: category.name, color: category.colorIndex }
})

/** Il pannello si chiude subito; poi si scrive, e solo quello che è cambiato. */
async function save(): Promise<void> {
  const n = name.value.trim()
  if (!n || !saved.value) return
  emit('close')
  const patch: { name?: string; colorIndex?: ColorIndex } = {}
  if (n !== saved.value.name) patch.name = n
  if (color.value !== saved.value.color) patch.colorIndex = color.value
  if (Object.keys(patch).length > 0) await repo.updateCategory(categoryId, patch)
}

/** Chiede conferma prima, perché eliminare una categoria non si può annullare (non passa dal Cestino). */
async function remove(): Promise<void> {
  if (!saved.value) return
  const ok = await confirm.ask(`Eliminare la categoria «${saved.value.name}»? Le sue task restano, senza categoria.`, 'Elimina')
  if (!ok) return
  emit('close')
  await repo.deleteCategory(categoryId)
}
</script>

<template>
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <h2 :id="headingId">Modifica categoria</h2>
    <label class="field">
      <input v-model="name" placeholder=" " autocomplete="off" maxlength="24" @keydown.enter.prevent="save" /><span>Nome</span>
    </label>
    <div :id="colorLabelId" class="label">Colore</div>
    <div class="swatches" role="radiogroup" :aria-labelledby="colorLabelId">
      <button
        v-for="s in swatches"
        :key="s.index"
        class="swatch"
        role="radio"
        :data-color="s.index"
        :aria-checked="s.selected"
        :aria-label="s.label"
        :style="s.style"
        @click="color = s.index"
      >
        <span class="ms" aria-hidden="true">check</span>
      </button>
    </div>
    <div class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('close')">Annulla</button>
      <button class="btn filled" :disabled="!canSave" @click="save">Salva</button>
    </div>
  </BottomSheet>
</template>

<style scoped>
.swatches{display:flex;flex-wrap:wrap;gap:4px;margin:0 4px 20px}
.swatch{position:relative;width:48px;height:48px;border-radius:50%;display:grid;place-items:center}
.swatch::before{content:"";position:absolute;inset:6px;border-radius:50%;background:var(--c)}
.swatch::after{content:"";position:absolute;inset:1px;border-radius:50%;border:2px solid transparent;transition:border-color .15s}
.swatch[aria-checked=true]::after{border-color:var(--c)}
.swatch .ms{position:relative;font-size:20px;color:var(--surface);opacity:0;transition:opacity .15s}
.swatch[aria-checked=true] .ms{opacity:1}
</style>
