<!--
  Lo schermo intero comune alle pagine di un PDF e alle immagini (spec Leggere §7.5 e §7.6, spec Immagini §7.6): una alla volta, riempie
  la larghezza su fondo nero e si gira con il dito partendo DENTRO lo schermo (mai dal bordo, che è di Android: misurato), anche da
  sopra i comandi. In basso a destra il numero e il pulsantino per uscire, in alto a sinistra il nome (se c'è): spariscono da soli e,
  spariti, non ricevono tocchi. Ingrandendo con due dita o con un doppio tocco compare «Riduci», che non sparisce mai.
  Che cosa mostrare arriva dallo slot, dentro un riquadro già della misura giusta; le barre di sistema le nasconde chi lo monta.
  Lo usano PdfReaderScreen.vue e ImageViewerScreen.vue.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { pageBox } from '../../core/pdfRender'
import { usePageTurn } from '../usePageTurn'
import { usePinchZoom } from '../usePinchZoom'

const { page, count, ratio, exitLabel, name = '', minFrame = 0, fromTop = false } = defineProps<{
  /** Quella mostrata, da 1. */
  page: number
  /** Quante sono. */
  count: number
  /** La forma di quella mostrata: altezza diviso larghezza. */
  ratio: number
  /** Cosa fa il pulsantino, per lo screen reader. */
  exitLabel: string
  /** Il nome da mostrare in alto a sinistra; senza, non compare niente. */
  name?: string
  /** L'altezza minima della cornice dei comandi, in punti: con un'immagine molto bassa il nome e il pulsantino si coprirebbero. */
  minFrame?: number
  /** Vero per ripartire dall'alto cambiando pagina; altrimenti lo scorrimento resta dov'era. */
  fromTop?: boolean
}>()

const emit = defineEmits<{
  /** Il dito ha girato: la pagina nuova. */
  turn: [page: number]
  /** Toccato il pulsantino. */
  exit: []
  /** La pagina va ridisegnata, larga così: dopo una misura, un cambio di pagina, il telefono girato o la fine di un ingrandimento. */
  redraw: [width: number]
}>()

/** Quanto si aspetta, dopo l'ultima pizzicata, prima di chiedere di ridisegnare alla nuova grandezza. */
const ZOOM_REDRAW_MS = 180
/** Oltre questo spostamento il dito stava trascinando, non toccando: il clic che segue non è un tocco. */
const TAP_TOLERANCE = 8
/** Quanto ingrandisce un doppio tocco; con due dita si sceglie di quanto. */
const TAP_ZOOM = 1.9
/** Dopo quanto, senza tocchi, i comandi spariscono. */
const IDLE_MS = 2500
/** Due tocchi entro questo tempo sono un doppio tocco. */
const DOUBLE_TAP_MS = 350

const full = useTemplateRef<HTMLElement>('full')
const scroller = useTemplateRef<HTMLElement>('scroller')
const pageEl = useTemplateRef<HTMLElement>('pageEl')

/** Vero quando i comandi sono spariti: così non ricevono nemmeno i tocchi. */
const idle = shallowRef(false)
/** Quanto è ingrandita la pagina: 1 = pagina intera. Lo cambiano il doppio tocco e le due dita. */
const zoom = shallowRef(1)
/** Vero con la pagina ingrandita: allora un dito la sposta invece di girarla, e compare «Riduci». */
const zoomed = computed(() => zoom.value > 1.01)
/** La misura dello schermo intero: da lì nasce quella della pagina, e ci si tengono dentro i comandi. */
const box = shallowRef({ width: 0, height: 0 })
/**
 * La misura della pagina: riempie la larghezza, l'altezza viene dalla sua forma, e l'ingrandimento la moltiplica.
 * È un calcolo, non un valore salvato, così cambia subito quando si pizzica: il ridisegno, più nitido, arriva dopo con calma.
 */
const size = computed(() => pageBox(box.value.width, 1, ratio, zoom.value))
const pageStyle = computed(() => ({ width: `${size.value.width}px`, height: `${size.value.height}px` }))
/**
 * La cornice che porta i comandi: grande come la pagina che si vede, così stanno **sopra il foglio** e non sul nero attorno,
 * che altrimenti sarebbe spazio tenuto da parte solo per loro. Con la pagina ingrandita la cornice si ferma allo schermo,
 * o i comandi finirebbero fuori; con una molto bassa non scende sotto `minFrame`.
 */
const frameStyle = computed(() => {
  if (size.value.width <= 0) return { width: '100%', height: '100%' }
  const inside = (wanted: number, screen: number) => (screen > 0 ? Math.min(wanted, screen) : wanted)
  return {
    width: `${inside(size.value.width, box.value.width)}px`,
    height: `${inside(Math.max(size.value.height, minFrame), box.value.height)}px`,
  }
})
/** La pagina segue il dito; ingrandita, resta ingrandita e si sposta. */
const wrapStyle = computed(() => ({ transform: `translateX(${turn.dx.value}px)` }))
/**
 * Cosa lascia fare al dito il contenitore che scorre: in su e in giù sempre (la pagina a tutta larghezza
 * può essere più alta dello schermo), anche di lato quando è ingrandita. Il giro di pagina resta all'app,
 * che decide dalla direzione del dito (ui/usePageTurn.ts).
 */
const scrollStyle = computed(() => ({ touchAction: zoomed.value ? 'pan-x pan-y' : 'pan-y' }))
/** La freccia esce dal bordo da cui è partito il dito; il verso lo decide la direzione del dito. */
const arrowGlyph = computed(() => (turn.dx.value < 0 ? 'chevron_left' : 'chevron_right'))
const arrowShown = computed(() => (Math.abs(turn.dx.value) > 8 ? turn.side.value : null))

const redraw = () => emit('redraw', size.value.width)

/** Misura lo schermo intero e chiede di disegnare. Lo chiama chi lo monta, quando le barre di sistema se ne sono andate; poi da solo, girando il telefono. */
function measure(): void {
  const rect = full.value?.getBoundingClientRect()
  if (!rect) return
  box.value = { width: rect.width, height: rect.height }
  redraw()
}
defineExpose({ measure })

let idleTimer: ReturnType<typeof setTimeout> | undefined
/** Riaccende i comandi e riparte il conto alla rovescia. «Riduci» non sparisce mai: è l'unica uscita visibile dall'ingrandimento. */
function wake(): void {
  idle.value = false
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    idle.value = true
  }, IDLE_MS)
}

/** Rimette l'ingrandimento a posto. */
function unzoom(): void {
  zoom.value = 1
  wake()
}

// Il gesto che gira pagina. Lo ascolta tutto lo schermo intero, non la pagina: con un'immagine bassa i comandi stanno a metà
// schermo, proprio dove si appoggia il pollice. Con la pagina ingrandita è spento (allora un dito la sposta).
const turn = usePageTurn(full, {
  pageCount: () => count,
  page: () => page,
  enabled: () => !zoomed.value,
  onTurn: n => {
    unzoom()
    emit('turn', n)
  },
})
const pinch = usePinchZoom({ zoom, growing: () => pageEl.value, scroller: () => scroller.value })

/** Dove il dito ha appoggiato, per sapere se quello che segue è un tocco o la coda di un trascinamento. */
let downAt: number | null = null
/** Vero se il dito ha appoggiato con i comandi spariti: li ha riaccesi, e il clic che segue può arrivare al pulsantino appena ricomparso. */
let wokeUp = false
/** Quando è stato l'ultimo tocco sulla pagina, per riconoscere il doppio tocco. */
let lastTap = 0

function onPointerdown(e: PointerEvent): void {
  wokeUp = idle.value
  wake()
  pinch.onPointerdown(e)
  downAt = e.clientX
}
function onPointerup(e: PointerEvent): void {
  pinch.onPointerup(e)
  // Un trascinamento si porta dietro un clic: non deve valere come tocco, o due pagine girate
  // in fretta farebbero scattare il doppio tocco e ingrandirebbero la pagina (come nel mockup).
  if (downAt !== null && Math.abs(e.clientX - downAt) > TAP_TOLERANCE) lastTap = 0
  downAt = null
}

/** Due tocchi vicini ingrandiscono, o rimettono a posto se si era già ingrandito. I tocchi sui comandi non arrivano qui. */
function onClick(e: MouseEvent): void {
  const now = Date.now()
  if (now - lastTap < DOUBLE_TAP_MS) {
    lastTap = 0
    // Anche il doppio tocco ingrandisce attorno al punto toccato, non verso un angolo.
    if (zoomed.value) unzoom()
    else void pinch.zoomAt(e.clientX, e.clientY, TAP_ZOOM)
    return
  }
  lastTap = now
}

/** Esce. Spariti i comandi, il primo tocco li riaccende e basta: altrimenti si uscirebbe per sbaglio (spec Leggere §7.5). */
function exit(): void {
  const asleep = idle.value || wokeUp
  wokeUp = false
  if (asleep) wake()
  else emit('exit')
}

// `flush: 'post'`: lo slot mostra già la pagina nuova.
watch(
  () => page,
  () => {
    if (fromTop && scroller.value) scroller.value.scrollTop = 0
    redraw()
  },
  { flush: 'post' },
)

/**
 * Cambiando ingrandimento la pagina va ridisegnata alla nuova grandezza, ma `zoom` cambia a ogni movimento delle dita:
 * si aspetta che la pizzicata sia finita. Nel frattempo resta visibile allargata dal CSS, solo più sgranata.
 */
let zoomTimer: ReturnType<typeof setTimeout> | undefined
watch(zoom, () => {
  clearTimeout(zoomTimer)
  zoomTimer = setTimeout(redraw, ZOOM_REDRAW_MS)
})

onMounted(() => {
  window.addEventListener('resize', measure)
  wake()
})
onUnmounted(() => {
  clearTimeout(idleTimer)
  clearTimeout(zoomTimer)
  window.removeEventListener('resize', measure)
})
</script>

<template>
  <div
    ref="full"
    class="full"
    :class="{ zoomed }"
    @pointerdown="onPointerdown"
    @pointermove="pinch.onPointermove"
    @pointerup="onPointerup"
    @pointercancel="onPointerup"
    @click="onClick"
  >
    <!-- La pagina riempie la larghezza: se viene più alta dello schermo, qui dentro si scorre. -->
    <div ref="scroller" class="fullScroll" :style="scrollStyle">
      <div class="sheetWrap" :style="wrapStyle">
        <div ref="pageEl" class="page" :style="pageStyle"><slot /></div>
      </div>
    </div>
    <div class="arrow l" :class="{ show: arrowShown === 'l' }" aria-hidden="true"><span class="ms">{{ arrowGlyph }}</span></div>
    <div class="arrow r" :class="{ show: arrowShown === 'r' }" aria-hidden="true"><span class="ms">{{ arrowGlyph }}</span></div>
    <!-- I comandi stanno sopra la pagina, dentro una cornice grande come il foglio che si vede. Due tocchi su di loro non sono un doppio tocco sulla pagina. -->
    <div class="pageFrame" :style="frameStyle" @click.stop>
      <span v-if="name" class="fullName" :class="{ idle }">{{ name }}</span>
      <!-- «Riduci» non sparisce mai: da uno stato in cui si entra si deve poter uscire con un comando visibile (dal mockup) -->
      <button v-if="zoomed" class="zoomTag" @click="unzoom"><span class="ms" aria-hidden="true">zoom_out</span>Riduci</button>
      <div class="fullBar" :class="{ idle }">
        <span class="pgCount">{{ page }} / {{ count }}</span>
        <button class="fullBtn" :aria-label="exitLabel" @click="exit"><span class="ms" aria-hidden="true">fullscreen_exit</span></button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* La pagina riempie la larghezza, su fondo nero; se è più alta dello schermo, si scorre */
.full{position:absolute;inset:0;z-index:40;background:#000;overflow:hidden;user-select:none;-webkit-user-select:none}
.page{position:relative;overflow:hidden}
.fullScroll{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain}
.sheetWrap{min-width:100%;min-height:100%;display:grid;place-items:center;will-change:transform}
/* La freccia che segue il dito, come nel gesto Indietro del Pixel */
.arrow{position:absolute;top:50%;z-index:3;width:44px;height:60px;margin-top:-30px;display:grid;place-items:center;background:rgba(255,255,255,.92);color:#1b1b1b;opacity:0;pointer-events:none;transition:opacity .12s}
.arrow.l{left:0;border-radius:0 30px 30px 0}
.arrow.r{right:0;border-radius:30px 0 0 30px}
.arrow.show{opacity:1}
.arrow .ms{font-size:26px}
/* La cornice dei comandi: grande come il foglio che si vede, centrata come lui, e trasparente ai tocchi */
.pageFrame{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:4;pointer-events:none}
/* Un trascinamento che parte da sopra i comandi resta nostro: senza, il browser lo prenderebbe per uno scorrimento */
.pageFrame > *{pointer-events:auto;touch-action:none}
/* I comandi: spariscono da soli, tornano a un tocco; spariti non ricevono tocchi */
.fullBar{position:absolute;right:14px;bottom:14px;display:flex;align-items:center;gap:10px;transition:opacity .3s}
.fullBar.idle{opacity:0;pointer-events:none}
/* Sopra il foglio bianco servono sfondi scuri e densi: al 55% il bianco sotto li schiariva troppo e il testo si leggeva male. */
.pgCount{padding:5px 11px;border-radius:14px;background:rgba(0,0,0,.7);color:#fff;font:500 13px/18px Roboto}
.fullBtn{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:rgba(0,0,0,.7);color:#fff}
.fullBtn:active{background:rgba(0,0,0,.86)}
/* Il nome non si tocca mai: il dito passa alla pagina sotto */
.pageFrame > .fullName{position:absolute;left:14px;top:14px;max-width:calc(100% - 28px);padding:5px 11px;border-radius:14px;background:rgba(0,0,0,.7);color:#fff;font:500 13px/18px Roboto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .3s;pointer-events:none}
.pageFrame > .fullName.idle{opacity:0}
.zoomTag{position:absolute;left:14px;bottom:14px;height:36px;padding:0 14px 0 10px;display:flex;align-items:center;gap:6px;border-radius:18px;background:rgba(0,0,0,.7);color:#fff;font:500 13px/18px Roboto}
.zoomTag .ms{font-size:18px}
.zoomTag:active{background:rgba(0,0,0,.86)}
</style>
