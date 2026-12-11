<!--
  Il pulsante rotondo "+" in basso a destra, per aggiungere qualcosa.
  Lo usano le schermate Giornata, Più avanti e Note.
-->
<script setup lang="ts">
/**
 * `label`: cosa fa il pulsante, per lo screen reader (es. "Nuova task"): a schermo c'è solo l'icona.
 * Niente emits: il @click del genitore arriva direttamente al pulsante.
 */
defineProps<{ label: string }>()
</script>

<template>
  <button class="fab" :aria-label="label"><span class="ms" aria-hidden="true">add</span></button>
</template>
