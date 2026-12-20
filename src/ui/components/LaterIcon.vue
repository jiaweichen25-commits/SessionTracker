<!--
  L'icona di Più avanti: un cerchio vuoto attraversato da una freccia che parte dal centro e buca il bordo destro
  con la punta, come una cosa che se ne va più in là. La usano il menù, l'azione "Rimanda a Più avanti"
  e lo stato vuoto di Più avanti.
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
/*
  La freccia parte dal centro del cerchio e ne buca il bordo destro con la punta.
  I numeri vengono dalla geometria del glifo: in `arrow_forward` la freccia occupa da 4/24 a 20/24 del suo quadrato,
  quindi con un corpo di .68em la coda cade a metà icona (38,8% + .68em/6) e la punta esce di un paio di px.
*/
.later-icon .arrow{position:absolute;left:38.8%;top:50%;transform:translateY(-50%);font-size:.68em;font-variation-settings:'FILL' 0,'wght' 700,'GRAD' 0,'opsz' 20}
</style>
