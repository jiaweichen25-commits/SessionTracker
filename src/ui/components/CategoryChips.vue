<!--
  La scelta della categoria nei pannelli della task, della nota e del documento: un chip per categoria del tipo giusto, più "Nuova".
  Un tocco sceglie o toglie; la pressione lunga (o il menù contestuale, o Maiusc+F10) apre il pannello della categoria
  per modificarla o eliminarla; "Nuova" lo apre per crearne una. La usano TaskSheet, NoteSheet e DocumentSheet, con v-model sull'id.
-->
<script setup lang="ts">
import { computed, onUnmounted, watch } from 'vue'
import type { Category, CategoryKind } from '../../core/model'
import { useRepo } from '../repo'
import { useCategorySheet } from '../sheets'
import { LONG_PRESS_MS } from '../useDaySwipe'
import { useLiveQuery } from '../useLiveQuery'
import CategoryMark from './CategoryMark.vue'

/**
 * La categoria di una task, di una nota o di un documento: un chip per categoria, con la sua forma colorata (un secondo tocco la toglie),
 * e "Nuova" per crearne una. v-model: l'id della categoria scelta, o null; `kind`: quali categorie mostrare (delle task,
 * delle note, di Leggere…); `labelledby`: id dell'etichetta "Categoria" che dà il nome al gruppo.
 */
const model = defineModel<string | null>({ required: true })
const { kind, labelledby } = defineProps<{ kind: CategoryKind; labelledby: string }>()

/** Oltre questo spostamento (px) il dito sta scorrendo la fila, non tenendo premuto un chip. */
const MOVE_TOLERANCE = 10

const repo = useRepo()
const categorySheet = useCategorySheet()
// null finché il database non risponde: così una scelta già fatta non viene tolta prima che le categorie arrivino.
const categories = useLiveQuery(() => repo.categories(kind), null as Category[] | null)
/** I chip pronti da disegnare: nome, se è scelto, forma e colore del segno. */
const chips = computed(() =>
  (categories.value ?? []).map(c => ({ id: c.id, name: c.name, pressed: model.value === c.id, shape: c.shape, colorIndex: c.colorIndex })),
)
const hasCategories = computed(() => chips.value.length > 0)

// Se la categoria scelta sparisce dall'elenco (eliminata), la scelta torna a nessuna.
watch(categories, list => {
  if (list && model.value && !list.some(c => c.id === model.value)) model.value = null
})

/** Il timer della pressione lunga e dove è cominciata. */
let timer: ReturnType<typeof setTimeout> | undefined
let start: { x: number; y: number } | null = null
/** Vero dopo una pressione lunga riuscita: il clic che il browser manda subito dopo non deve scegliere né togliere. */
let longPressed = false

function cancelPress(): void {
  clearTimeout(timer)
  timer = undefined
  start = null
}

/** Apre il pannello della categoria per modificarla o eliminarla. */
function edit(id: string): void {
  void categorySheet.open({ mode: 'edit', categoryId: id })
}

function onPointerDown(e: PointerEvent, id: string): void {
  cancelPress()
  longPressed = false
  start = { x: e.clientX, y: e.clientY }
  timer = setTimeout(() => {
    timer = undefined
    longPressed = true
    edit(id)
  }, LONG_PRESS_MS)
}

function onPointerMove(e: PointerEvent): void {
  if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE) cancelPress()
}

/** Il menù contestuale (anche la pressione lunga di Android lo manda): apre la modifica, se la pressione lunga non l'ha già fatto. */
function onContextMenu(e: Event, id: string): void {
  e.preventDefault()
  if (longPressed) return
  cancelPress()
  longPressed = true
  edit(id)
}

/** Da tastiera: Maiusc+F10 o il tasto menù contestuale aprono la modifica. */
function onKeyDown(e: KeyboardEvent, id: string): void {
  if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
    e.preventDefault()
    edit(id)
  }
}

/** Un tocco sceglie la categoria, un secondo tocco la toglie; dopo una pressione lunga non fa niente. */
function onClick(id: string): void {
  if (longPressed) {
    longPressed = false
    return
  }
  model.value = model.value === id ? null : id
}

/** "Nuova": il pannello della categoria crea una categoria di questo tipo, che diventa subito quella scelta. */
async function add(): Promise<void> {
  const id = await categorySheet.open({ mode: 'new', kind })
  if (id) model.value = id
}

onUnmounted(cancelPress)
</script>

<template>
  <div class="chips" role="group" :aria-labelledby="labelledby">
    <button
      v-for="c in chips"
      :key="c.id"
      class="chip cat-chip"
      :aria-pressed="c.pressed"
      aria-description="Tieni premuto per modificare"
      @click="onClick(c.id)"
      @pointerdown="onPointerDown($event, c.id)"
      @pointermove="onPointerMove"
      @pointerup="cancelPress"
      @pointercancel="cancelPress"
      @pointerleave="cancelPress"
      @contextmenu="onContextMenu($event, c.id)"
      @keydown="onKeyDown($event, c.id)"
    >
      <span class="ms chk" aria-hidden="true">check</span><CategoryMark :shape="c.shape" :color-index="c.colorIndex" />{{ c.name }}
    </button>
    <button class="chip assist" @click="add"><span class="ms" aria-hidden="true">add</span>Nuova</button>
  </div>
  <p v-if="hasCategories" class="chips-hint">Tieni premuta una categoria per modificarla.</p>
</template>

<style scoped>
/* Niente menù di Android "copia/seleziona" sulla pressione lunga: la pressione lunga apre la modifica. */
.cat-chip{-webkit-touch-callout:none;user-select:none}
.chips-hint{margin:-4px 4px 16px;font:400 12px/16px Roboto;color:var(--on-surface-variant)}
</style>
