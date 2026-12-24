<!--
  La barretta in basso, finché un audio è caricato (spec Audio §7.6): titolo, play o pausa, la × che lo chiude, e in alto un filo che
  dice a che punto è. Un tocco sul titolo apre il lettore sopra la schermata in cui si è.
  La monta App.vue sotto le schermate, che si accorciano: niente animazione, o si misurerebbero alte sbagliate.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useLayers } from '../layers'
import { usePlayer } from '../player'
import { usePosition } from '../usePosition'

const layers = useLayers()
const player = usePlayer()
const { state, doc, toggleButton } = player
const position = usePosition()
/** Quanta parte è passata, da 0 a 100; 0 se la durata non si sa. */
const filled = computed(() => {
  const duration = state.value?.durationMs ?? doc.value?.durationMs
  return duration ? Math.min(100, (position.value / duration) * 100) : 0
})
</script>

<template>
  <div class="mini" role="region" aria-label="Audio in ascolto">
    <div class="bar" aria-hidden="true"><i :style="{ width: `${filled}%` }"></i></div>
    <button class="mini-title" :aria-label="`Apri il lettore: ${doc?.name ?? ''}`" @click="layers.open('player')">{{ doc?.name }}</button>
    <button class="icon-btn" :aria-label="toggleButton.label" @click="player.toggle()"><span class="ms fill" aria-hidden="true">{{ toggleButton.icon }}</span></button>
    <button class="icon-btn" aria-label="Chiudi l'audio" @click="player.close()"><span class="ms" aria-hidden="true">close</span></button>
  </div>
</template>

<style scoped>
/* 64 px più la barra di Android, che da qui in giù è sua (in base.css le schermate non la contano più) */
.mini{position:relative;flex:none;height:calc(64px + var(--nav-h));display:flex;align-items:center;padding:0 4px var(--nav-h) 0;background:var(--surface-c-high)}
.bar{position:absolute;left:0;right:0;top:0;height:2px;background:var(--outline-variant)}
.bar i{display:block;height:100%;background:var(--primary)}
.mini-title{flex:1;min-width:0;height:64px;padding:0 8px 0 16px;font:500 14px/20px Roboto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style>
