<!--
  L'icona di Più avanti: il cerchio con la freccia verso destra dentro (`arrow_circle_right`).
  La usano il menù, l'azione "Rimanda a Più avanti" e lo stato vuoto di Più avanti.

  È un glifo di Material Symbols, lo stesso font della spunta di Giornata (`task_alt`): così le due voci
  del menù hanno cerchio, tratto e grandezza identici, e si distinguono solo per quello che c'è dentro.
  Prima era un disegno a mano, perché la punta della freccia usciva dal cerchio e l'anello andava interrotto;
  ora la freccia sta dentro e il glifo basta.
-->
<script setup lang="ts">
import { computed } from 'vue'

/** `size`: la grandezza in px, di base 24 come le altre icone. */
const { size = 24 } = defineProps<{ size?: number }>()

const style = computed(() => ({ width: `${size}px`, height: `${size}px`, fontSize: `${size}px` }))
</script>

<template>
  <span class="later-icon" :style="style" aria-hidden="true"><span class="ms">arrow_circle_right</span></span>
</template>

<style scoped>
.later-icon{display:inline-block;flex:none;line-height:1}
.later-icon > .ms{font-size:1em;display:block}
</style>
