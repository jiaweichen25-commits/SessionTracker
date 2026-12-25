<!--
  Il lettore di un video e il suo schermo intero (spec Video §7.4, §7.5 e §7.7). È una schermata sola: a schermo intero, il livello 'watchFull',
  lo stesso <video> copre tutto e i comandi gli stanno sopra su un velo, così passando dall'uno all'altro non si interrompe.
  Qui stanno i tocchi sul video, i comandi che spariscono, l'orientamento e «Riservata»; il punto, la velocità e chi ferma chi in useVideoPlayback.ts.
  Si apre da «Video»; Indietro torna dallo schermo intero al lettore, e dal lettore all'elenco.
-->
<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import type { Category, VideoDocument } from '../../core/model'
import { VideoRefusedError } from '../../core/video'
import { enterFullscreen, exitFullscreen } from '../../platform/fullscreen'
import { setOrientation } from '../../platform/orientation'
import CategoryMark from '../components/CategoryMark.vue'
import VideoControls from '../components/VideoControls.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useRelock, useSecureScreen } from '../reserved'
import { LONG_PRESS_MS } from '../useDaySwipe'
import { useLiveQuery } from '../useLiveQuery'
import { useVideoPlayback } from '../useVideoPlayback'

/** Il video da guardare, com'era nell'elenco. */
const { doc } = defineProps<{ doc: VideoDocument }>()

/** Quanto restano i comandi a schermo intero, mentre il video va. */
const IDLE_MS = 2500
/** Oltre questo spostamento (px) il dito non sta tenendo premuto. */
const MOVE_TOLERANCE = 10
/** Un punto trasparente al posto dell'immagine che la WebView di Android mette da sé finché il video non c'è. */
const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const repo = useRepo()
const layers = useLayers()
const playback = useVideoPlayback(useTemplateRef<HTMLVideoElement>('video'), doc)
const { ready, broken, playing, held, wide, dragging } = playback
const refused = new VideoRefusedError().message

const categories = useLiveQuery(() => repo.categories('video'), [] as Category[])
const category = computed(() => categories.value.find(c => c.id === doc.categoryId) ?? null)

useSecureScreen(() => doc.reserved)
useRelock(() => doc.reserved, () => layers.closeFrom('watch'))

/* ---- Schermo intero ---- */

const full = computed(() => layers.isOpen('watchFull'))
const exit = (): void => layers.closeFrom('watchFull')
watch(broken, exit)
// L'orientamento segue la schermata che c'è, non chi ha premuto cosa: così torna giusto in ogni modo di uscire.
watch(() => (!layers.isOpen('watch') ? 'free' : full.value && wide.value ? 'landscape' : 'portrait'), setOrientation, { immediate: true })
/** Vero se le barre di sistema le ha tolte questa schermata. */
let barsHidden = false
function hideBars(on: boolean): void {
  if (on === barsHidden) return
  barsHidden = on
  void (on ? enterFullscreen() : exitFullscreen())
}
watch(full, hideBars)

/* ---- I comandi a schermo intero spariscono mentre il video va ---- */

const idle = shallowRef(false)
let idleTimer: ReturnType<typeof setTimeout> | undefined
/** Mostra i comandi, e li fa sparire dopo un po' se il video va e nessuno sta trascinando. */
function wake(): void {
  clearTimeout(idleTimer)
  idle.value = false
  if (full.value && playing.value && !dragging.value && !held.value) idleTimer = setTimeout(() => (idle.value = true), IDLE_MS)
}
watch([full, playing, dragging, held], wake)
/** Finché si usano i comandi, l'attesa ricomincia. */
const stayAwake = (): void => {
  if (!idle.value) wake()
}

/* ---- I tocchi sul video ---- */

const onControl = (e: Event): boolean => (e.target as Element).closest('button,input,.speed') !== null
let holdTimer: ReturnType<typeof setTimeout> | undefined
/** Da dove è partito il dito che sta premendo. */
let from: { x: number; y: number } | null = null
/** Vero se la pressione è diventata un 2×: il clic che arriva alla fine non è un tocco. */
let boosted = false

function onDown(e: PointerEvent): void {
  stayAwake()
  boosted = false
  if (e.button !== 0 || onControl(e)) return
  from = { x: e.clientX, y: e.clientY }
  // Il dito può uscire dal video: quando si alza bisogna saperlo comunque.
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  clearTimeout(holdTimer)
  holdTimer = setTimeout(() => {
    playback.hold(true)
    boosted = held.value
  }, LONG_PRESS_MS)
}
function onMove(e: PointerEvent): void {
  stayAwake()
  if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > MOVE_TOLERANCE) clearTimeout(holdTimer)
}
/** Il dito si è alzato, o qualcosa l'ha interrotto. */
function onUp(): void {
  clearTimeout(holdTimer)
  from = null
  playback.hold(false)
}
/** Nel lettore un tocco ferma o fa ripartire; a schermo intero mostra o nasconde i comandi. */
function onTap(e: Event): void {
  if (onControl(e)) return
  if (boosted) boosted = false
  else if (!full.value) playback.toggle()
  else if (idle.value || !playing.value) wake()
  else {
    clearTimeout(idleTimer)
    idle.value = true
  }
}

onScopeDispose(() => {
  clearTimeout(idleTimer)
  clearTimeout(holdTimer)
  hideBars(false)
  setOrientation('free')
})
</script>

<template>
  <section class="screen player" aria-label="Lettore video">
    <header v-if="!full" class="topbar">
      <button class="icon-btn" aria-label="Indietro" @click="layers.close()"><span class="ms" aria-hidden="true">arrow_back</span></button>
    </header>
    <div
      class="vbox"
      :class="{ full, boost: held }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @contextmenu.prevent
      @click="onTap"
    >
      <video ref="video" playsinline preload="auto" disablepictureinpicture :poster="NO_POSTER"></video>
      <p v-if="broken" class="broken" role="alert">{{ refused }}</p>
      <div class="fast" aria-hidden="true">2×<span class="ms fill">fast_forward</span></div>
      <button v-if="!full" class="go-full" aria-label="Schermo intero" :disabled="!ready || broken" @click="layers.open('watchFull')"><span class="ms" aria-hidden="true">fullscreen</span></button>
      <div v-else class="over" :class="{ idle }" :inert="idle">
        <div class="name">{{ doc.name }}</div>
        <VideoControls :playback="playback" full @exit="exit" />
      </div>
    </div>
    <div v-if="!full" class="body">
      <h1>{{ doc.name }}</h1>
      <div class="cat"><span v-if="category" class="meta"><CategoryMark :shape="category.shape" :color-index="category.colorIndex" />{{ category.name }}</span></div>
      <VideoControls :playback="playback" :full="false" />
    </div>
  </section>
</template>

<style scoped>
/* I comandi in basso, dove arriva il pollice; se non ci stanno (carattere grande) si scorre */
.player{overflow-y:auto}
.body{flex:1 0 auto;display:flex;flex-direction:column;justify-content:flex-end;padding:16px 24px calc(var(--nav-h) + 24px)}
h1{margin:0;font:400 22px/28px Roboto;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cat{display:flex;align-items:center;min-height:20px;margin:4px 0 12px;font:400 14px/20px Roboto;color:var(--on-surface-variant)}
/* Il video riempie la larghezza; uno verticale non passa metà schermo, così i comandi restano visibili */
.vbox{position:relative;flex:none;display:flex;align-items:center;justify-content:center;min-height:120px;background:#000;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
video{display:block;width:100%;max-height:50vh;aspect-ratio:auto 16/9;object-fit:contain}
.broken{position:absolute;inset:0;margin:0;display:grid;place-items:center;padding:0 24px;text-align:center;font:400 14px/20px Roboto;color:#fff}
.go-full{position:absolute;right:8px;bottom:8px;width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:rgba(0,0,0,.6);color:#fff}
.go-full:disabled{opacity:.38;cursor:default}
/* A schermo intero lo stesso video copre tutto; sopra, gli stessi comandi in bianco su un velo, scostati dalla fotocamera del telefono */
.vbox.full{position:absolute;inset:0;z-index:10}
.full video{height:100%;max-height:none}
.over{position:absolute;inset:0;display:flex;flex-direction:column;padding:calc(var(--status-h) + 16px) calc(env(safe-area-inset-right,0px) + 28px) calc(var(--nav-h) + 12px) calc(env(safe-area-inset-left,0px) + 28px);background:rgba(0,0,0,.45);color:#fff;transition:opacity .3s;--on-surface:#fff;--primary:#fff;--on-primary:#1D1B20;--surface-c-highest:rgba(255,255,255,.35);--surface-c-high:rgba(60,60,60,.85);--secondary-container:rgba(255,255,255,.28);--on-secondary-container:#fff}
/* Spariti, i comandi non ricevono tocchi: il primo tocco li riporta e basta */
.over.idle{opacity:0;pointer-events:none}
.name{font:500 16px/24px Roboto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Tenendo premuto: l'etichetta in alto, e a schermo intero i comandi si tolgono di mezzo */
.fast{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:2;display:none;align-items:center;gap:4px;height:32px;padding:0 12px;border-radius:16px;background:rgba(0,0,0,.6);color:#fff;font:500 14px/20px Roboto;pointer-events:none}
.fast .ms{font-size:18px}
.full .fast{top:calc(var(--status-h) + 12px)}
.boost .fast{display:flex}
.boost .over{opacity:0}
@media (prefers-reduced-motion:reduce){.over{transition:none}}
</style>
