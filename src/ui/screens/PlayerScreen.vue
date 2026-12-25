<!--
  Il lettore di un audio, a schermata intera, con i comandi in basso (spec Audio §7.4): la barra che si trascina, la velocità
  (SpeedControl.vue), «Riascolta piano», precedente, play e prossimo. La categoria dell'audio è la sua playlist (§7.10).
  Per un audio riservato lo schermo è protetto finché si è qui.
  Si apre dall'elenco «Audio» o dalla barretta, sopra qualunque schermata; Indietro la chiude e l'audio continua.
-->
<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { clock, spokenTime } from '../../core/audio'
import type { Category } from '../../core/model'
import AppIcon from '../components/AppIcon.vue'
import CategoryMark from '../components/CategoryMark.vue'
import SpeedControl from '../components/SpeedControl.vue'
import { useLayers } from '../layers'
import { usePlayer } from '../player'
import { useRepo } from '../repo'
import { useSecureScreen } from '../reserved'
import { useLiveQuery } from '../useLiveQuery'
import { usePosition } from '../usePosition'

const repo = useRepo()
const layers = useLayers()
const player = usePlayer()
const { state, playlist, toggleButton } = player
const position = usePosition()

/** La scheda dell'audio; resta l'ultima quando l'audio si chiude, così la schermata esce con il suo nome. */
const doc = shallowRef(player.doc.value)
watch(player.doc, d => {
  if (d) doc.value = d
})
useSecureScreen(() => doc.value?.reserved ?? false)
const categories = useLiveQuery(() => repo.categories('audio'), [] as Category[])
const category = computed(() => categories.value.find(c => c.id === doc.value?.categoryId) ?? null)
/** Il posto nella playlist, da 0. */
const index = computed(() => playlist.value.findIndex(d => d.id === player.id.value))

const duration = computed(() => state.value?.durationMs ?? doc.value?.durationMs ?? null)
/** Il punto sotto il dito mentre si trascina la barra; null se non la si tocca. */
const dragged = shallowRef<number | null>(null)
/** Vero dopo il rilascio, finché il lettore non risponde dal punto nuovo: intanto la barra resta lì, invece di tornare un attimo indietro. */
let released = false
const shown = computed(() => dragged.value ?? position.value)
const filled = computed(() => (duration.value ? (shown.value / duration.value) * 100 : 0))
const spoken = computed(() => (duration.value === null ? spokenTime(shown.value) : `${spokenTime(shown.value)} di ${spokenTime(duration.value)}`))

const valueOf = (e: Event): number => Number((e.target as HTMLInputElement).value)
function onDrag(e: Event): void {
  released = false
  dragged.value = valueOf(e)
}
function onDrop(e: Event): void {
  dragged.value = valueOf(e)
  released = true
  player.seek(dragged.value)
}
watch(state, (s, before) => {
  // Trascinando, se intanto è cominciato un altro audio il punto sotto il dito non è più suo.
  if (released || s?.id !== before?.id) dragged.value = null
})

const speed = computed(() => state.value?.speed ?? doc.value?.speed ?? 1)
const keepSpeed = (v: number): void => void player.keepSpeed(repo, v).catch(err => console.error(err))
</script>

<template>
  <section class="screen player" aria-label="Lettore audio">
    <header class="topbar">
      <button class="icon-btn" aria-label="Indietro" @click="layers.close()"><span class="ms" aria-hidden="true">arrow_back</span></button>
    </header>
    <div class="body">
      <div class="art" aria-hidden="true"><span><AppIcon name="audio" /></span></div>
      <h1>{{ doc?.name }}</h1>
      <div class="cat">
        <template v-if="category">
          <span class="meta"><CategoryMark :shape="category.shape" :color-index="category.colorIndex" />{{ category.name }}</span>
          <span v-if="playlist.length > 1" class="meta">&nbsp;· {{ index + 1 }} di {{ playlist.length }}</span>
        </template>
      </div>
      <!-- Di un audio senza durata non si sa dove finisce: la barra non si trascina -->
      <input
        class="range"
        type="range"
        aria-label="Punto dell'audio"
        min="0"
        :max="duration ?? 0"
        step="1000"
        :value="shown"
        :disabled="duration === null"
        :aria-valuetext="spoken"
        :style="{ '--p': `${filled}%` }"
        @input="onDrag"
        @change="onDrop"
      />
      <div class="times"><span class="now">{{ clock(shown) }}</span><span class="end">{{ duration === null ? '' : clock(duration) }}</span></div>
      <!-- Sopra i tasti, in diagonale: la velocità a sinistra e «Riascolta piano» a destra -->
      <div class="tools">
        <SpeedControl :speed="speed" @change="player.setSpeed" @keep="keepSpeed" />
        <button class="key" aria-label="Riascolta piano" :aria-pressed="state?.slow ?? false" @click="player.replaySlow()">
          <span class="ms" aria-hidden="true">replay</span><b aria-hidden="true">2</b>
        </button>
      </div>
      <div class="keys">
        <button class="key" aria-label="Audio precedente" :disabled="index <= 0" @click="player.skip(-1)"><span class="ms fill" aria-hidden="true">skip_previous</span></button>
        <button class="play" :aria-label="toggleButton.label" @click="player.toggle()"><span class="ms fill" aria-hidden="true">{{ toggleButton.icon }}</span></button>
        <button class="key" aria-label="Prossimo audio" :disabled="index < 0 || index === playlist.length - 1" @click="player.skip(1)"><span class="ms fill" aria-hidden="true">skip_next</span></button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* I comandi in basso, dove arriva il pollice; se non ci stanno (telefono in orizzontale, carattere grande) si scorre */
.player{overflow-y:auto}
.body{flex:1 0 auto;display:flex;flex-direction:column;justify-content:flex-end;padding:0 24px calc(var(--nav-h) + 24px)}
.art{flex:1;display:grid;place-items:center;min-height:120px}
.art span{width:112px;height:112px;border-radius:28px;display:grid;place-items:center;background:var(--surface-c-highest);color:var(--on-surface-variant);font-size:48px}
h1{margin:0;font:400 22px/28px Roboto;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cat{display:flex;align-items:center;min-height:20px;margin:4px 0 12px;font:400 14px/20px Roboto;color:var(--on-surface-variant)}
.times{display:flex;justify-content:space-between;margin-top:-8px;font:400 12px/16px Roboto;color:var(--on-surface-variant);font-variant-numeric:tabular-nums}
.tools{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:12px}
.keys{display:flex;align-items:center;justify-content:center;gap:28px;margin:0 0 16px}
.key,.play{position:relative;flex:none;border-radius:50%;display:grid;place-items:center}
.key{width:56px;height:56px;color:var(--on-surface)}
.play{width:72px;height:72px;background:var(--primary);color:var(--on-primary)}
.key .ms,.play .ms{font-size:36px}
/* «Riascolta piano»: Material Symbols non ha una freccia con il 2, il numero si scrive dentro */
.key b{position:absolute;left:0;right:0;top:23px;text-align:center;font:500 12px/14px Roboto}
/* Mentre si va piano il pulsante è acceso */
.key[aria-pressed=true]{background:var(--secondary-container);color:var(--on-secondary-container)}
.key::before,.play::before{content:"";position:absolute;inset:0;border-radius:inherit;background:currentColor;opacity:0;transition:opacity .15s}
.key:active::before,.play:active::before{opacity:.12}
.key:disabled{color:color-mix(in srgb,var(--on-surface) 38%,transparent);cursor:default}
.key:disabled::before{display:none}
/* In orizzontale lo spazio serve ai comandi */
@media (max-height:500px){.art{display:none}}
</style>
