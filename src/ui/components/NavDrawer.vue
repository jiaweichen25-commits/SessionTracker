<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { Destination } from '../layers'

const { open, current, soon, backup } = defineProps<{
  open: boolean
  current: Destination
  soon: boolean
  backup: { text: string; stale: boolean }
}>()
const emit = defineEmits<{ go: [dest: Destination] }>()

const MAIN: ReadonlyArray<{ dest: Destination; icon: string; label: string }> = [
  { dest: 'day', icon: 'today', label: 'Giornata' },
  { dest: 'later', icon: 'event_upcoming', label: 'Più avanti' },
  { dest: 'notes', icon: 'sticky_note_2', label: 'Note' },
  { dest: 'archive', icon: 'inventory_2', label: 'Archivio' },
]

const mainItems = computed(() => MAIN.map(item => ({ ...item, active: current === item.dest, badge: item.dest === 'later' && soon })))
const exportActive = computed(() => current === 'export')
const settingsActive = computed(() => current === 'settings')

/* Focus moves into the menu when it opens and back to where it was when it closes. */
const drawer = useTemplateRef<HTMLElement>('drawer')
let returnFocus: HTMLElement | null = null
watch(
  () => open,
  async isOpen => {
    if (isOpen) {
      returnFocus = document.activeElement as HTMLElement | null
      await nextTick()
      drawer.value?.focus({ preventScroll: true })
    } else {
      returnFocus?.focus({ preventScroll: true })
      returnFocus = null
    }
  },
)
</script>

<template>
  <nav ref="drawer" class="drawer" :class="{ open }" aria-label="Menù" tabindex="-1" :inert="!open">
    <div class="drawer-head">SessionTracker</div>
    <button
      v-for="item in mainItems"
      :key="item.dest"
      class="nav-item"
      :class="{ active: item.active }"
      :aria-current="item.active ? 'page' : undefined"
      @click="emit('go', item.dest)"
    >
      <span class="ms" aria-hidden="true">{{ item.icon }}</span><span class="nav-label">{{ item.label }}</span
      ><span v-if="item.badge" class="badge-dot"></span>
    </button>
    <div class="divider" role="separator"></div>
    <button class="nav-item" :class="{ active: exportActive }" :aria-current="exportActive ? 'page' : undefined" @click="emit('go', 'export')">
      <span class="ms" aria-hidden="true">ios_share</span><span class="nav-label">Esporta<small :class="{ stale: backup.stale }">{{ backup.text }}</small></span>
    </button>
    <div class="grow"></div>
    <button class="nav-item" :class="{ active: settingsActive }" :aria-current="settingsActive ? 'page' : undefined" @click="emit('go', 'settings')">
      <span class="ms" aria-hidden="true">settings</span><span class="nav-label">Impostazioni</span>
    </button>
  </nav>
</template>
