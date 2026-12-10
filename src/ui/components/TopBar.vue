<script setup lang="ts">
import { computed } from 'vue'

const { title, nav = 'menu', badge = false } = defineProps<{ title: string; nav?: 'menu' | 'back'; badge?: boolean }>()
const emit = defineEmits<{ nav: [] }>()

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
