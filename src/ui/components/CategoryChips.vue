<!--
  La scelta della categoria nel pannello della task: un chip per categoria, più "Nuova" per crearne una al volo.
  La usa TaskSheet, con v-model sull'id della categoria.
-->
<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import type { Category } from '../../core/model'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'
import CategoryMark from './CategoryMark.vue'

/**
 * La categoria di una task: un chip per categoria, con la sua forma colorata (un secondo tocco la toglie), e "Nuova" per aggiungerne una sul momento.
 * v-model: l'id della categoria scelta, o null; `labelledby`: id dell'etichetta "Categoria" che dà il nome al gruppo.
 */
const model = defineModel<string | null>({ required: true })
const { labelledby } = defineProps<{ labelledby: string }>()

const repo = useRepo()
const categories = useLiveQuery(() => repo.categories('task'), [] as Category[])
/** I chip pronti da disegnare: nome, se è scelto, forma e colore del segno. */
const chips = computed(() =>
  categories.value.map(c => ({ id: c.id, name: c.name, pressed: model.value === c.id, shape: c.shape, colorIndex: c.colorIndex })),
)
/**
 * Vero mentre si scrive il nome di una categoria nuova: il campo prende il posto di "Nuova".
 * Invio aggiunge; Esc chiude solo il campo, perché il tasto si ferma lì e non arriva a Indietro (che chiuderebbe il pannello).
 */
const adding = shallowRef(false)
const name = shallowRef('')
const nameInput = useTemplateRef<HTMLInputElement>('nameInput')

/** Mostra il campo del nome e ci porta il fuoco, appena è nella pagina. */
async function startAdding(): Promise<void> {
  name.value = ''
  adding.value = true
  await nextTick()
  nameInput.value?.focus()
}

/** Crea la categoria e la sceglie subito (resta anche se poi il pannello si chiude con Annulla); con il nome vuoto chiude solo il campo. */
async function add(): Promise<void> {
  const n = name.value.trim()
  adding.value = false
  if (!n) return
  // Provvisorio fino al Task 7 del piano (pannello della categoria con colore e forma scelti dall'utente).
  model.value = (await repo.addCategory({ name: n, kind: 'task', colorIndex: 1, shape: 'star' })).id
}

/** Un tocco sceglie la categoria, un secondo tocco la toglie. */
function toggle(id: string): void {
  model.value = model.value === id ? null : id
}
</script>

<template>
  <div class="chips" role="group" :aria-labelledby="labelledby">
    <button v-for="c in chips" :key="c.id" class="chip" :aria-pressed="c.pressed" @click="toggle(c.id)">
      <span class="ms chk" aria-hidden="true">check</span><CategoryMark :shape="c.shape" :color-index="c.colorIndex" />{{ c.name }}
    </button>
    <span v-if="adding" class="newcat">
      <input
        ref="nameInput"
        v-model="name"
        placeholder="Nome della categoria"
        maxlength="24"
        aria-label="Nome della nuova categoria"
        @keydown.enter.prevent="add"
        @keydown.esc.stop.prevent="adding = false"
      />
      <button class="btn text" @click="add">Aggiungi</button>
    </span>
    <button v-else class="chip assist" @click="startAdding"><span class="ms" aria-hidden="true">add</span>Nuova</button>
  </div>
</template>
