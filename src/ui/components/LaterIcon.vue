<!--
  L'icona di Più avanti: il cerchio con la spunta di Giornata, più una piccola freccia verso destra in basso a destra,
  su un dischetto del colore dello sfondo che la stacca dal cerchio. La usano il menù, l'azione "Rimanda a Più avanti"
  e lo stato vuoto di Più avanti. Lo sfondo del dischetto viene da --later-icon-bg (di base --surface).
-->
<script setup lang="ts">
import { computed } from 'vue'

/** `size`: la grandezza in px, di base 24 come le altre icone. */
const { size = 24 } = defineProps<{ size?: number }>()

const style = computed(() => ({ width: `${size}px`, height: `${size}px`, fontSize: `${size}px` }))
</script>

<template>
  <span class="later-icon" :style="style" aria-hidden="true">
    <span class="ms">task_alt</span><span class="ms arrow">arrow_forward</span>
  </span>
</template>

<style scoped>
.later-icon{position:relative;display:inline-block;flex:none;line-height:1}
.later-icon > .ms{font-size:1em;display:block}
.later-icon .arrow{position:absolute;right:-.2em;bottom:-.16em;font-size:.6em;padding:.05em;border-radius:50%;background:var(--later-icon-bg,var(--surface));font-variation-settings:'FILL' 0,'wght' 700,'GRAD' 0,'opsz' 20}
</style>
