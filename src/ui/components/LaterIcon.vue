<!--
  L'icona di Più avanti: un cerchio vuoto con una piccola freccia verso destra che esce dal cerchio,
  a metà altezza, come una cosa che se ne va più in là. La usano il menù, l'azione "Rimanda a Più avanti"
  e lo stato vuoto di Più avanti. Il dischetto che stacca la freccia dal cerchio prende il colore
  dello sfondo da --later-icon-bg (di base --surface).
-->
<script setup lang="ts">
import { computed } from 'vue'

/** `size`: la grandezza in px, di base 24 come le altre icone. */
const { size = 24 } = defineProps<{ size?: number }>()

const style = computed(() => ({ width: `${size}px`, height: `${size}px`, fontSize: `${size}px` }))
</script>

<template>
  <span class="later-icon" :style="style" aria-hidden="true">
    <span class="ms">radio_button_unchecked</span><span class="ms arrow">arrow_forward</span>
  </span>
</template>

<style scoped>
.later-icon{position:relative;display:inline-block;flex:none;line-height:1}
.later-icon > .ms{font-size:1em;display:block}
/* La freccia sta a metà altezza, quasi tutta dentro il cerchio, e solo la punta esce dal bordo destro;
   il dischetto la stacca dal tratto. */
.later-icon .arrow{position:absolute;right:-.05em;top:50%;margin-top:-.3em;font-size:.6em;padding:.05em .02em;border-radius:50%;background:var(--later-icon-bg,var(--surface));font-variation-settings:'FILL' 0,'wght' 700,'GRAD' 0,'opsz' 20}
</style>
