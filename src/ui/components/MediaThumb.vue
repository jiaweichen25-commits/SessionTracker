<!--
  L'anteprima quadrata di un'immagine, a sinistra del suo nome: 56 punti, angoli arrotondati, ritagliata al centro.
  La usano l'elenco «Immagini» e il pannello dell'immagine. Senza anteprima mostra un'icona.
-->
<script setup lang="ts">
/** `thumb`: l'anteprima come `data:` URL, o null se non si è riusciti a crearla; `missing`: il file non c'è più, e l'anteprima sbiadisce. */
defineProps<{ thumb: string | null; missing?: boolean }>()
</script>

<template>
  <!-- alt vuoto: il nome è già scritto accanto. -->
  <span class="thumb" :class="{ missing }"><img v-if="thumb" :src="thumb" alt="" /><span v-else class="ms" aria-hidden="true">image</span></span>
</template>

<style scoped>
.thumb{position:relative;flex:none;width:56px;height:56px;border-radius:8px;overflow:hidden;background:var(--surface-c-highest);display:grid;place-items:center;color:var(--on-surface-variant)}
.thumb img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
/* Un filo di contorno: un'immagine bianca su fondo chiaro altrimenti non ha bordi */
.thumb::after{content:"";position:absolute;inset:0;border-radius:inherit;border:1px solid var(--outline-variant)}
.thumb.missing{opacity:.45}
</style>
