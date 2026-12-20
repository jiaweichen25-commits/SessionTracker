<!--
  L'icona di Più avanti: un cerchio aperto a destra, attraversato da una freccia grossa che parte da dentro
  il cerchio ed esce dall'apertura con la punta — una cosa che se ne va più in là.
  La usano il menù, l'azione "Rimanda a Più avanti" e lo stato vuoto di Più avanti.

  È disegnata a mano e non composta con due glifi di Material Symbols: il cerchio va **interrotto** dove passa
  la freccia, e due glifi sovrapposti non lo permettono (il cerchio del font è sempre intero).
  Misure nel quadrato 24×24: cerchio con centro (10, 12) e raggio 8,5, quindi bordo esterno a 19,5;
  l'apertura è l'arco che manca tra −28° e +28°, giusto quanto serve a far passare la punta.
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
        d="M17.5 16A8.5 8.5 0 1 1 17.5 8"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- L'asta parte da dentro il cerchio, vicino alla parete di sinistra. -->
      <line data-part="shaft" x1="5" y1="12" x2="17.5" y2="12" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" />
      <!-- La punta esce dall'apertura e supera il bordo. -->
      <polygon data-part="head" points="17,8.4 23.6,12 17,15.6" fill="currentColor" />
    </svg>
  </span>
</template>

<style scoped>
.later-icon{display:inline-block;flex:none;line-height:0}
</style>
