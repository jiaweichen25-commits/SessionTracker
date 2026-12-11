<!--
  La barra in alto di ogni schermata: a sinistra il pulsante del menù o la freccia indietro, poi il titolo.
  La usano tutte le schermate e la giornata dell'Archivio; cosa fa il pulsante lo decide chi la usa.
-->
<script setup lang="ts">
import { computed } from 'vue'

/**
 * `title`: il titolo; `nav`: 'menu' mostra il pulsante del menù, 'back' la freccia indietro;
 * `badge`: pallino rosso sul menù, quando una scadenza di Più avanti è entro 7 giorni.
 * Emette `nav` al tocco del pulsante a sinistra. Lo slot accoglie eventuali pulsanti dopo il titolo.
 */
const { title, nav = 'menu', badge = false } = defineProps<{ title: string; nav?: 'menu' | 'back'; badge?: boolean }>()
const emit = defineEmits<{ nav: [] }>()

/** Con il pallino, lo screen reader sente anche il motivo. */
const menuLabel = computed(() => (badge ? 'Apri il menù, una scadenza in Più avanti entro 7 giorni' : 'Apri il menù'))
</script>

<template>
  <header class="topbar">
    <button v-if="nav === 'menu'" class="icon-btn" :aria-label="menuLabel" @click="emit('nav')">
      <span class="ms" aria-hidden="true">menu</span><span v-if="badge" class="badge-dot"></span>
    </button>
    <button v-else class="icon-btn" aria-label="Indietro" @click="emit('nav')">
      <span class="ms" aria-hidden="true">arrow_back</span>
    </button>
    <h1 class="title">{{ title }}</h1>
    <slot />
  </header>
</template>
