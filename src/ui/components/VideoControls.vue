<!--
  I comandi di un video (spec Video §7.4 e §7.5): la barra che si trascina, la velocità (SpeedControl.vue), «Riascolta piano», indietro di 10
  secondi, play e avanti di 30. Sono gli stessi nel lettore e a schermo intero, dove `full` li dispone per il video e aggiunge il pulsante per uscire.
  Li usa VideoPlayerScreen.vue, che gli passa la riproduzione (useVideoPlayback.ts).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { clock, spokenTime } from '../../core/audio'
import { BACK_MS, FORWARD_MS } from '../../core/video'
import type { useVideoPlayback } from '../useVideoPlayback'
import SpeedControl from './SpeedControl.vue'

const { playback } = defineProps<{ playback: ReturnType<typeof useVideoPlayback>; full: boolean }>()
/** Si è toccato «Esci dallo schermo intero». */
defineEmits<{ exit: [] }>()

const { ready, broken, playing, ended, slow, position, duration, speed } = playback
/** Prima che il video sia pronto, e se non si apre, i comandi sono spenti. */
const off = computed(() => !ready.value || broken.value)
const toggleButton = computed(() =>
  playing.value ? { icon: 'pause', label: 'Pausa' } : ended.value ? { icon: 'replay', label: 'Ricomincia' } : { icon: 'play_arrow', label: 'Riproduci' },
)
const filled = computed(() => (duration.value ? (position.value / duration.value) * 100 : 0))
const spoken = computed(() => (duration.value === null ? spokenTime(position.value) : `${spokenTime(position.value)} di ${spokenTime(duration.value)}`))
const valueOf = (e: Event): number => Number((e.target as HTMLInputElement).value)
</script>

<template>
  <div class="video-controls" :class="{ full }">
    <div class="seek">
      <span class="now">{{ clock(position) }}</span>
      <!-- Di un video senza durata non si sa dove finisce: la barra non si trascina -->
      <input
        class="range"
        type="range"
        aria-label="Punto del video"
        min="0"
        :max="duration ?? 0"
        step="100"
        :value="position"
        :disabled="off || duration === null"
        :aria-valuetext="spoken"
        :style="{ '--p': `${filled}%` }"
        @input="playback.scrub(valueOf($event))"
        @change="playback.drop(valueOf($event))"
      />
      <span class="end">{{ duration === null ? '' : clock(duration) }}</span>
    </div>
    <div class="tools">
      <SpeedControl :speed="speed" @change="playback.setSpeed" @keep="playback.keepSpeed" />
      <button class="key" aria-label="Riascolta piano" :aria-pressed="slow" :disabled="off" @click="playback.replaySlow()">
        <span class="ms" aria-hidden="true">replay</span><b aria-hidden="true">2</b>
      </button>
      <button v-if="full" class="key exit" aria-label="Esci dallo schermo intero" @click="$emit('exit')"><span class="ms" aria-hidden="true">fullscreen_exit</span></button>
    </div>
    <div class="keys">
      <button class="key" aria-label="Indietro di 10 secondi" :disabled="off" @click="playback.seekBy(-BACK_MS)"><span class="ms" aria-hidden="true">replay_10</span></button>
      <button class="play" :aria-label="toggleButton.label" :disabled="off" @click="playback.toggle()"><span class="ms fill" aria-hidden="true">{{ toggleButton.icon }}</span></button>
      <button class="key" aria-label="Avanti di 30 secondi" :disabled="off" @click="playback.seekBy(FORWARD_MS)"><span class="ms" aria-hidden="true">forward_30</span></button>
    </div>
  </div>
</template>

<style scoped>
/* Nel lettore: la barra con i tempi sotto, la velocità e «Riascolta piano» in diagonale sopra i tasti, come in Audio */
.seek{display:grid;grid-template-columns:1fr auto;font:400 12px/16px Roboto;color:var(--on-surface-variant);font-variant-numeric:tabular-nums}
.seek .range{grid-row:1;grid-column:1/-1}
.seek span{grid-row:2;margin-top:-8px}
.tools{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:12px}
.keys{display:flex;align-items:center;justify-content:center;gap:28px;margin:8px 0 16px}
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
.play:disabled{background:color-mix(in srgb,var(--on-surface) 12%,transparent);color:color-mix(in srgb,var(--on-surface) 38%,transparent);cursor:default}
.key:disabled::before,.play:disabled::before{display:none}
/* A schermo intero: i tasti al centro del video, sotto la barra con i tempi ai lati e poi il resto */
.full{flex:1;min-height:0;display:flex;flex-direction:column}
.full .keys{order:-1;gap:40px;margin:auto 0}
.full .seek{grid-template-columns:auto 1fr auto;align-items:center;column-gap:12px;color:inherit}
.full .seek .range,.full .seek span{grid-row:1;grid-column:auto;margin:0}
.full .tools{justify-content:flex-start;gap:4px;margin:-4px -12px 0}
.full .speed.open{flex:1 1 240px;max-width:320px}
.exit{margin-left:auto}
</style>
