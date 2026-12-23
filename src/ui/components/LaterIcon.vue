<!--
  L'icona di Più avanti: l'orologio con la freccia (`update`), scelta dall'utente il 2026-12-23.
  La usano il menù, l'azione "Rimanda a Più avanti" e lo stato vuoto di Più avanti.

  È un glifo di Material Symbols, lo stesso font della spunta di Giornata (`task_alt`): le due voci del menù
  restano della stessa famiglia, stesso tratto e stessa grandezza. Dice il tempo che passa, non una direzione:
  in Più avanti le cose aspettano il loro momento, non vanno "a destra".
  Prima era un disegno a mano, poi `arrow_circle_right`; un glifo solo basta, quindi niente SVG.
-->
<script setup lang="ts">
import { computed } from 'vue'

/** `size`: la grandezza in px, di base 24 come le altre icone. */
const { size = 24 } = defineProps<{ size?: number }>()

const style = computed(() => ({ width: `${size}px`, height: `${size}px`, fontSize: `${size}px` }))
</script>

<template>
  <span class="later-icon" :style="style" aria-hidden="true"><span class="ms">update</span></span>
</template>

<style scoped>
.later-icon{display:inline-block;flex:none;line-height:1}
.later-icon > .ms{font-size:1em;display:block}
</style>
