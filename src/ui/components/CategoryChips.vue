<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { Category } from '../../core/model'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'

/** The category of a task: one chip per category (a second tap clears it) and "Nuova" to add one on the spot. */
const model = defineModel<string | null>({ required: true })
defineProps<{ labelledby: string }>()

const repo = useRepo()
const categories = useLiveQuery(() => repo.categories(), [] as Category[])
const adding = ref(false)
const name = ref('')
const nameInput = ref<HTMLInputElement>()

async function startAdding(): Promise<void> {
  name.value = ''
  adding.value = true
  await nextTick()
  nameInput.value?.focus()
}

async function add(): Promise<void> {
  const n = name.value.trim()
  adding.value = false
  if (!n) return
  model.value = (await repo.addCategory(n)).id
}

function toggle(id: string): void {
  model.value = model.value === id ? null : id
}
</script>

<template>
  <div class="chips" role="group" :aria-labelledby="labelledby">
    <button v-for="c in categories" :key="c.id" class="chip" :aria-pressed="model === c.id" @click="toggle(c.id)">
      <span class="ms chk" aria-hidden="true">check</span><i class="dot" :style="{ '--c': `var(--cat-${c.colorIndex})` }"></i>{{ c.name }}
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
