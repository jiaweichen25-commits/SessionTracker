<!--
  L'icona di Più avanti: un cerchio aperto a destra, attraversato da una freccia grossa che parte da dentro
  il cerchio ed esce dall'apertura con la punta — una cosa che se ne va più in là.
  La usano il menù, l'azione "Rimanda a Più avanti" e lo stato vuoto di Più avanti.

  È disegnata a mano e non composta con due glifi di Material Symbols: il cerchio va **interrotto** dove passa
  la freccia, e due glifi sovrapposti non lo permettono (il cerchio del font è sempre intero).
  Il cerchio è **lo stesso di Giornata** (`task_alt`): nel quadrato 24×24, centro (12, 12), raggio 9 e tratto 2,
  quindi bordo esterno a 22. Come lì la spunta esce dall'apertura in alto a destra, qui ne esce la punta
  della freccia: l'arco manca tra −14° e +14°, giusto quanto serve alla punta.
-->
<script setup lang="ts">
import { computed } from 'vue'

/** `size`: la grandezza in px, di base 24 come le altre icone. */
const { size = 24 } = defineProps<{ size?: number }>()

const box = computed(() => String(size))
</script>

<template>
  <span class="later-icon" aria-hidden="true">
    <svg :width="box" :height="box" viewBox="0 0 24 24" fill="none">
      <!-- L'anello, aperto a destra: parte sotto l'apertura e gira dall'altra parte. -->
      <path
        data-part="ring"
        d="M20.73 14.18A9 9 0 1 1 20.73 9.82"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- L'asta sta dentro il cerchio, orizzontale e grossa come nel disegno di riferimento. -->
      <line data-part="shaft" x1="5.5" y1="12" x2="16.5" y2="12" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
      <!-- La punta esce dall'apertura e supera il bordo, come la spunta di Giornata. -->
      <polygon data-part="head" points="15.8,8.5 22.8,12 15.8,15.5" fill="currentColor" />
    </svg>
  </span>
</template>

<style scoped>
.later-icon{display:inline-block;flex:none;line-height:0}
</style>
