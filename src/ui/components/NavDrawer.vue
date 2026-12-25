<!--
  Il menù laterale: Giornata, Più avanti, Note, Archivio, poi Leggere, Immagini, Audio e Video (il gruppo dei media, tra due divisori),
  Esporta (con la data dell'ultimo backup) e Impostazioni in basso.
  Lo monta App.vue sul livello 'drawer'; la voce scelta torna ad App.vue, che apre la schermata.
-->
<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { Destination } from '../layers'
import AppIcon from './AppIcon.vue'
import LaterIcon from './LaterIcon.vue'

const { open, current, soon, backup } = defineProps<{
  /** Il menù è aperto. */
  open: boolean
  /** La destinazione evidenziata come attuale. */
  current: Destination
  /** Pallino rosso su Più avanti: una scadenza entro 7 giorni o già passata. */
  soon: boolean
  /** La riga sotto Esporta ("Ultimo backup: …"); `stale` la colora quando il backup manca o è vecchio. */
  backup: { text: string; stale: boolean }
}>()
/** `go`: l'utente ha toccato una voce. */
const emit = defineEmits<{ go: [dest: Destination] }>()

/** Le voci principali; Esporta e Impostazioni sono a parte nel template, perché hanno un aspetto diverso. L'icona 'later' è LaterIcon (spunta con freccia). */
const MAIN: ReadonlyArray<{ dest: Destination; icon: string; label: string }> = [
  { dest: 'day', icon: 'task_alt', label: 'Giornata' },
  { dest: 'later', icon: 'later', label: 'Più avanti' },
  { dest: 'notes', icon: 'sticky_note_2', label: 'Note' },
  { dest: 'archive', icon: 'shelves', label: 'Archivio' },
]

/** Il gruppo dei media, tra due divisori. `lined`: l'icona resta di sole linee anche da attiva, perché riempita la pellicola avrebbe il centro scuro. */
const MEDIA: ReadonlyArray<{ dest: Destination; icon: string; label: string; lined?: boolean }> = [
  { dest: 'read', icon: 'auto_stories', label: 'Leggere' },
  { dest: 'images', icon: 'photo_library', label: 'Immagini' },
  { dest: 'audio', icon: 'audio', label: 'Audio' },
  { dest: 'video', icon: 'theaters', label: 'Video', lined: true },
]

const mainItems = computed(() => MAIN.map(item => ({ ...item, active: current === item.dest, badge: item.dest === 'later' && soon })))
const mediaItems = computed(() => MEDIA.map(item => ({ ...item, active: current === item.dest })))
const exportActive = computed(() => current === 'export')
const settingsActive = computed(() => current === 'settings')

/* Il fuoco entra nel menù quando si apre e torna dov'era quando si chiude. */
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
      <LaterIcon v-if="item.icon === 'later'" /><span v-else class="ms" aria-hidden="true">{{ item.icon }}</span><span class="nav-label">{{ item.label }}</span
      ><span v-if="item.badge" class="badge-dot"></span>
    </button>
    <div class="divider" role="separator"></div>
    <button
      v-for="item in mediaItems"
      :key="item.dest"
      class="nav-item"
      :class="{ active: item.active }"
      :aria-current="item.active ? 'page' : undefined"
      @click="emit('go', item.dest)"
    >
      <AppIcon :name="item.icon" :filled="item.active" :class="{ lined: item.lined }" /><span class="nav-label">{{ item.label }}</span>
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
