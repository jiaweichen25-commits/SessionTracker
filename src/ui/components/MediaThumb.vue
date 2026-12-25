<!--
  L'anteprima quadrata di un'immagine o di un video, a sinistra del suo nome: 56 punti, angoli arrotondati, ritagliata al centro.
  La usano gli elenchi «Immagini» e «Video» e il loro pannello. Senza anteprima mostra un'icona;
  nell'elenco una riservata mostra lo scudo, perché l'anteprima è già il contenuto.
-->
<script setup lang="ts">
import AppIcon from './AppIcon.vue'

/** `thumb`: l'anteprima come `data:` URL, o null se non si è riusciti a crearla; `missing`: il file non c'è più, e l'anteprima sbiadisce; `reserved`: lo scudo al posto dell'anteprima; `icon`: quella che si vede senza anteprima. */
const { icon = 'image' } = defineProps<{ thumb: string | null; missing?: boolean; reserved?: boolean; icon?: string }>()
</script>

<template>
  <!-- alt vuoto: il nome è già scritto accanto. -->
  <span class="thumb" :class="{ missing }"><img v-if="thumb && !reserved" :src="thumb" alt="" /><AppIcon v-else :name="reserved ? 'shield_lock' : icon" /></span>
</template>

<style scoped>
.thumb{position:relative;flex:none;width:56px;height:56px;border-radius:8px;overflow:hidden;background:var(--surface-c-highest);display:grid;place-items:center;color:var(--on-surface-variant)}
.thumb img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
/* Un filo di contorno: un'immagine bianca su fondo chiaro altrimenti non ha bordi */
.thumb::after{content:"";position:absolute;inset:0;border-radius:inherit;border:1px solid var(--outline-variant)}
.thumb.missing{opacity:.45}
</style>
