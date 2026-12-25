<!--
  Il pannello della categoria: crearne una nuova (nome, colore, forma) o modificarne una esistente, anche eliminandola.
  Si apre sopra il pannello della task, della nota o del documento, dai chip: "Nuova" o la pressione lunga (useCategorySheet).
  Lo monta App.vue sul livello 'categorySheet'.
-->
<script setup lang="ts">
import { computed, onMounted, shallowRef, useId } from 'vue'
import type { CategoryKind, ColorIndex, Shape } from '../../core/model'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import type { CategoryRequest } from '../sheets'
import { SHAPES } from '../shapes'
import BottomSheet from './BottomSheet.vue'
import CategoryMark from './CategoryMark.vue'

/**
 * Una categoria nuova o da modificare. `request`: 'new' con il tipo (task, nota, PDF…), oppure 'edit' con l'id; `open`: pannello visibile.
 * Emette `done` con l'id della categoria creata (solo in 'new', dopo Salva), altrimenti null: App.vue chiude il pannello.
 */
const { request, open } = defineProps<{ request: CategoryRequest; open: boolean }>()
const emit = defineEmits<{ done: [createdId: string | null] }>()

/** I colori che si possono scegliere, ordinati per tinta, ognuno con il nome che legge lo screen reader. */
const COLORS: ReadonlyArray<[ColorIndex, string]> = [
  [1, 'Verde'], [9, 'Lime'], [4, 'Verde acqua'], [10, 'Ciano'], [2, 'Blu'], [7, 'Indaco'],
  [11, 'Viola'], [12, 'Fucsia'], [5, 'Rosa'], [3, 'Arancione'], [8, 'Grigio'], [13, 'Nero'],
]

/** Cosa resta quando si elimina una categoria, per tipo. */
const KEPT = {
  task: 'Le sue task restano',
  note: 'Le sue note restano',
  pdf: 'I suoi PDF restano',
  image: 'Le sue immagini restano',
  audio: 'I suoi audio restano',
  video: 'I suoi video restano',
} as const satisfies Record<CategoryKind, string>

const repo = useRepo()
const layers = useLayers()
const confirm = useConfirm()
const headingId = useId()
const colorLabelId = useId()
const shapeLabelId = useId()

const name = shallowRef('')
/** Il colore scelto; null finché l'utente non ne sceglie uno (una categoria nuova non ne ha di partenza). */
const color = shallowRef<ColorIndex | null>(null)
const shape = shallowRef<Shape>('star')
/** Di cosa è la categoria: per una nuova viene dalla richiesta, per una esistente dal database. */
const kind = shallowRef<CategoryKind>(request.mode === 'new' ? request.kind : 'task')
/** La categoria com'è salvata, per scrivere solo quello che cambia e per nominarla nella conferma; null per una nuova. */
const saved = shallowRef<{ name: string; color: ColorIndex; shape: Shape } | null>(null)

const editing = request.mode === 'edit'
const heading = editing ? 'Modifica categoria' : 'Nuova categoria'
/** Vero mentre una categoria nuova si sta scrivendo: un secondo tocco su Salva non ne crea un'altra. */
const saving = shallowRef(false)
const canSave = computed(() => name.value.trim().length > 0 && color.value !== null && !saving.value)
/** Vero mentre sopra il pannello c'è il dialog di conferma. */
const covered = computed(() => layers.isOpen('dialog'))
const swatches = computed(() =>
  COLORS.map(([index, label]) => ({ index, label, selected: color.value === index, style: { '--c': `var(--cat-${index})` } })),
)
/** Le forme da scegliere. Una categoria con una forma o un colore non più tra le scelte li tiene, finché non se ne tocca un altro. */
const shapes = computed(() => SHAPES.map(s => ({ ...s, selected: shape.value === s.shape })))

/* In modifica carica la categoria; se nel frattempo è sparita, il pannello si chiude. */
onMounted(async () => {
  if (request.mode !== 'edit') return
  const category = await repo.getCategory(request.categoryId)
  if (!category) {
    emit('done', null)
    return
  }
  name.value = category.name
  color.value = category.colorIndex
  shape.value = category.shape
  kind.value = category.kind
  saved.value = { name: category.name, color: category.colorIndex, shape: category.shape }
})

/** Una nuova si crea e poi il pannello si chiude, con il suo id; in modifica il pannello si chiude subito e si scrive solo quello che è cambiato. */
async function save(): Promise<void> {
  const n = name.value.trim()
  if (!n || color.value === null || saving.value) return
  if (request.mode === 'new') {
    saving.value = true
    const created = await repo.addCategory({ name: n, kind: kind.value, colorIndex: color.value, shape: shape.value })
    emit('done', created.id)
    return
  }
  if (!saved.value) return
  emit('done', null)
  const patch: { name?: string; colorIndex?: ColorIndex; shape?: Shape } = {}
  if (n !== saved.value.name) patch.name = n
  if (color.value !== saved.value.color) patch.colorIndex = color.value
  if (shape.value !== saved.value.shape) patch.shape = shape.value
  if (Object.keys(patch).length > 0) await repo.updateCategory(request.categoryId, patch)
}

/** Chiede conferma prima, perché eliminare una categoria non si può annullare (non passa dal Cestino). */
async function remove(): Promise<void> {
  if (request.mode !== 'edit' || !saved.value) return
  const ok = await confirm.ask(`Eliminare la categoria «${saved.value.name}»? ${KEPT[kind.value]}, senza categoria.`, 'Elimina')
  if (!ok) return
  emit('done', null)
  await repo.deleteCategory(request.categoryId)
}
</script>

<template>
  <BottomSheet :open="open" :covered="covered" :labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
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
    <div :id="shapeLabelId" class="label">Forma</div>
    <div class="shapes" role="radiogroup" :aria-labelledby="shapeLabelId">
      <button
        v-for="s in shapes"
        :key="s.shape"
        class="shape"
        role="radio"
        :aria-checked="s.selected"
        :aria-label="s.label"
        @click="shape = s.shape"
      >
        <CategoryMark :shape="s.shape" :color-index="color" :size="24" />
      </button>
    </div>
    <div v-if="editing" class="sheet-acts">
      <button class="act danger" @click="remove"><span class="ms" aria-hidden="true">delete</span>Elimina</button>
    </div>
    <div class="sheet-foot">
      <button class="btn text" @click="emit('done', null)">Annulla</button>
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
.shapes{display:flex;flex-wrap:wrap;gap:4px;margin:0 4px 20px}
.shape{width:48px;height:48px;border-radius:24px;display:grid;place-items:center;transition:background-color .15s}
.shape[aria-checked=true]{background:var(--secondary-container)}
</style>
