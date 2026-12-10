<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { Destination } from '../layers'

const props = defineProps<{ open: boolean; current: Destination; soon: boolean; backup: { text: string; stale: boolean } }>()
const emit = defineEmits<{ go: [dest: Destination] }>()

const MAIN: ReadonlyArray<{ dest: Destination; icon: string; label: string }> = [
  { dest: 'day', icon: 'today', label: 'Giornata' },
  { dest: 'later', icon: 'event_upcoming', label: 'Più avanti' },
  { dest: 'notes', icon: 'sticky_note_2', label: 'Note' },
  { dest: 'archive', icon: 'inventory_2', label: 'Archivio' },
]

const el = ref<HTMLElement>()
let returnFocus: HTMLElement | null = null
watch(
  () => props.open,
  async open => {
    if (open) {
      returnFocus = document.activeElement as HTMLElement | null
      await nextTick()
      el.value?.focus({ preventScroll: true })
    } else {
      returnFocus?.focus({ preventScroll: true })
      returnFocus = null
    }
  },
)
</script>

<template>
  <nav ref="el" class="drawer" :class="{ open }" aria-label="Menù" tabindex="-1" :inert="!open">
    <div class="drawer-head">SessionTracker</div>
    <button
      v-for="item in MAIN"
      :key="item.dest"
      class="nav-item"
      :class="{ active: current === item.dest }"
      :aria-current="current === item.dest ? 'page' : undefined"
      @click="emit('go', item.dest)"
    >
      <span class="ms" aria-hidden="true">{{ item.icon }}</span><span class="nav-label">{{ item.label }}</span
      ><span v-if="item.dest === 'later' && soon" class="badge-dot"></span>
    </button>
    <div class="divider" role="separator"></div>
    <button
      class="nav-item"
      :class="{ active: current === 'export' }"
      :aria-current="current === 'export' ? 'page' : undefined"
      @click="emit('go', 'export')"
    >
      <span class="ms" aria-hidden="true">ios_share</span><span class="nav-label">Esporta<small :class="{ stale: backup.stale }">{{ backup.text }}</small></span>
    </button>
    <div class="grow"></div>
    <button
      class="nav-item"
      :class="{ active: current === 'settings' }"
      :aria-current="current === 'settings' ? 'page' : undefined"
      @click="emit('go', 'settings')"
    >
      <span class="ms" aria-hidden="true">settings</span><span class="nav-label">Impostazioni</span>
    </button>
  </nav>
</template>
