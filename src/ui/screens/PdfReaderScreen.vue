<!--
  Il lettore di un PDF, nelle sue due modalità (spec §7.4 e §7.5).
  Fuori dallo schermo intero: le pagine una sotto l'altra, che si scorrono; in alto Indietro, il nome del PDF
  e il pulsante dello schermo intero (l'icona a quattro angoli, non le frecce oblique).
  A schermo intero: le barre di sistema spariscono, la pagina riempie la larghezza dello schermo e si gira con il dito
  partendo DENTRO la pagina (mai dal bordo, che è di Android: misurato, spec §6). In basso a destra il numero
  di pagina e il pulsantino per uscire, che spariscono da soli e, spariti, non ricevono tocchi; ingrandendo
  con due dita o con un doppio tocco compare «Riduci», che non sparisce mai.
  Si disegnano solo le pagine vicine a quella in vista: una dispensa intera tutta su canvas finirebbe la memoria.
  Lo monta App.vue sul livello 'reader'; quale PDF leggere lo dice ui/reader.ts.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, triggerRef, useTemplateRef, watch } from 'vue'
import type { Document } from '../../core/model'
import { anchorShift, pageBox, pinchZoom, renderScale } from '../../core/pdfRender'
import { serialQueue } from '../../core/serial'
import { documentSource } from '../../platform/documentFiles'
import { enterFullscreen, exitFullscreen } from '../../platform/fullscreen'
import { type OpenPdf, openPdf } from '../../platform/pdf'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { usePageTurn } from '../usePageTurn'

/** `documentId`: il PDF da leggere. */
const { documentId } = defineProps<{ documentId: string }>()

/** Quante schermate prima e dopo quella in vista tenere disegnate. */
const RENDER_MARGIN = 1
/** Quanto si aspetta, dopo l'ultima pizzicata, prima di ridisegnare le pagine alla nuova grandezza. */
const ZOOM_REDRAW_MS = 180
/** Oltre questo spostamento il dito stava trascinando, non toccando: il clic che segue non è un tocco. */
const TAP_TOLERANCE = 8
/** Quanto ingrandisce un doppio tocco a schermo intero; con due dita si sceglie di quanto. */
const FULL_ZOOM = 1.9
/** Dopo quanto, senza tocchi, i comandi dello schermo intero spariscono. */
const IDLE_MS = 2500
/** Due tocchi entro questo tempo sono un doppio tocco. */
const DOUBLE_TAP_MS = 350
/** La forma di una pagina A4, usata come segnaposto finché PDF.js non dice la misura vera. */
const A4_RATIO = 1.414

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()

const name = shallowRef('')
const pageCount = shallowRef(0)
/** La pagina in vista, da 1. */
const page = shallowRef(1)
/** L'ingrandimento con due dita fuori dallo schermo intero: 1 = pagina larga quanto lo schermo. */
const zoom = shallowRef(1)
/**
 * Quanto è alta ogni pagina rispetto alla sua larghezza, letta dal PDF man mano che serve.
 * Le pagine di un PDF non hanno tutte la stessa forma (una tavola orizzontale in mezzo a una dispensa),
 * e dare a tutte quella della pagina 1 le schiaccerebbe.
 */
const ratios = shallowRef(new Map<number, number>())
/**
 * La forma della pagina `n`. Finché non si sa, quella della prima pagina letta (di solito sono tutte uguali), e solo
 * se non se n'è letta nessuna quella di un A4: in un mazzo di slide le pagine alte come un A4 si accorcerebbero
 * tutte insieme appena lette, spostando l'elenco sotto le dita.
 */
const ratioOf = (n: number) => ratios.value.get(n) ?? ratios.value.values().next().value ?? A4_RATIO
/** Vero a schermo intero. */
const full = shallowRef(false)
/** Vero quando i comandi dello schermo intero sono spariti: così non ricevono nemmeno i tocchi. */
const idle = shallowRef(false)
/** Quanto è ingrandita la pagina a schermo intero: 1 = pagina intera. Lo cambiano il doppio tocco e le due dita. */
const fullZoom = shallowRef(1)
/** Vero con la pagina ingrandita: allora un dito la sposta invece di girarla, e compare «Riduci». */
const zoomed = computed(() => fullZoom.value > 1.01)
/**
 * La misura della pagina a schermo intero: riempie la larghezza, l'altezza viene dalla forma della pagina,
 * e l'ingrandimento la moltiplica. È un calcolo, non un valore salvato, così cambia subito quando si pizzica:
 * il ridisegno del canvas, più nitido, arriva dopo con calma.
 */
const fullSize = computed(() => pageBox(boxSize.value.width, 1, ratioOf(page.value), fullZoom.value))
/** La misura dello schermo intero: da lì nasce quella della pagina, e ci si tengono dentro i comandi. */
const boxSize = shallowRef({ width: 0, height: 0 })

const box = useTemplateRef<HTMLElement>('box')
const pageEls = useTemplateRef<HTMLElement[]>('pageEls')
const fullBox = useTemplateRef<HTMLElement>('fullBox')
const fullScroll = useTemplateRef<HTMLElement>('fullScroll')
const fullPageEl = useTemplateRef<HTMLElement>('fullPageEl')
const pagesEl = useTemplateRef<HTMLElement>('pagesEl')
const wrap = useTemplateRef<HTMLElement>('wrap')
const fullCanvas = useTemplateRef<HTMLCanvasElement>('fullCanvas')

let pdf: OpenPdf | null = null
/**
 * Tutti i disegni passano di qui, uno alla volta: PDF.js rifiuta due `render()` insieme sullo stesso canvas,
 * e girando pagina in fretta o pizzicando ne partirebbero decine insieme.
 */
const draw = serialQueue()
/** Vero dopo che la schermata è stata chiusa: il caricamento, che è asincrono, si ferma invece di scrivere su un componente che non c'è più. */
let gone = false
/** Le pagine già disegnate nell'elenco, per non rifarle a ogni scorrimento. */
const drawn = new Set<number>()
/** La pagina salvata per ultima: non si riscrive la stessa. */
let savedPage = 1

const pageStyle = (n: number) => ({ aspectRatio: `1 / ${ratioOf(n)}` })
const fullPageStyle = computed(() => ({ width: `${fullSize.value.width}px`, height: `${fullSize.value.height}px` }))
/**
 * La cornice che porta i comandi: grande come la pagina che si vede, così il numero di pagina, il pulsantino
 * e «Riduci» stanno **sopra il foglio** e non sul nero attorno, che altrimenti sarebbe spazio tenuto da parte
 * solo per loro. Con la pagina ingrandita la cornice si ferma allo schermo, o i comandi finirebbero fuori.
 */
const frameStyle = computed(() => {
  if (fullSize.value.width <= 0) return { width: '100%', height: '100%' }
  const limite = (pagina: number, schermo: number) => (schermo > 0 ? Math.min(pagina, schermo) : pagina)
  return {
    width: `${limite(fullSize.value.width, boxSize.value.width)}px`,
    height: `${limite(fullSize.value.height, boxSize.value.height)}px`,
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

/**
 * Dove comincia la pagina `n` dentro il lettore. `offsetTop` è misurato rispetto a `.screen`, che è l'elemento
 * posizionato più vicino, quindi comprende anche la barra in alto: va tolto l'inizio del lettore, altrimenti
 * aprendo un PDF alla pagina 1 lo scorrimento partirebbe già un centinaio di pixel più in basso.
 */
function topOf(n: number): number {
  const el = pageEls.value?.[n - 1]
  if (!el || !box.value) return 0
  return el.offsetTop - box.value.offsetTop
}

/** La pagina che occupa l'alto della finestra: l'ultima che comincia prima della riga di scorrimento. */
function pageAtTop(): number {
  const els = pageEls.value
  const top = box.value?.scrollTop ?? 0
  if (!els?.length) return page.value
  let found = 1
  for (let i = 0; i < els.length; i++) {
    if (topOf(i + 1) <= top + 1) found = i + 1
  }
  return found
}

/** L'ultima pagina di cui si vede almeno un pezzo: con le slide, basse e larghe, in verticale se ne vedono quattro insieme. */
function lastVisible(): number {
  const bottom = (box.value?.scrollTop ?? 0) + (box.value?.clientHeight ?? 0)
  let n = page.value
  while (n < pageCount.value && topOf(n + 1) < bottom) n++
  return n
}

/** Salva la pagina raggiunta, se è cambiata. */
function savePage(n: number): void {
  if (n === savedPage) return
  savedPage = n
  void repo.updateDocument(documentId, { lastPage: n })
}

/** La misura della pagina `n`, ricordando la sua forma: così ogni pagina tiene la propria. */
async function sizeOf(n: number): Promise<{ width: number; height: number }> {
  const size = await pdf!.pageSize(n)
  if (size.width > 0 && ratios.value.get(n) !== size.height / size.width) {
    ratios.value.set(n, size.height / size.width)
    triggerRef(ratios)
  }
  return size
}

/**
 * Disegna le pagine vicine a quella in vista e libera quelle lontane.
 * I disegni passano tutti dalla stessa coda: PDF.js rifiuta due `render()` insieme sullo stesso canvas.
 */
async function drawNearby(): Promise<void> {
  const els = pageEls.value
  if (!pdf || !els?.length) return
  const first = Math.max(1, page.value - RENDER_MARGIN - 1)
  const lastWanted = () => Math.min(pageCount.value, Math.max(page.value + RENDER_MARGIN + 1, lastVisible() + 1))
  const wanted = new Set<number>()
  // La forma si legge comunque: serve a dare a ogni pagina il suo posto, anche prima di disegnarla.
  // Leggendola le pagine possono accorciarsi e scoprirne altre: si va avanti finché l'ultima non cambia più.
  for (let n = first; n <= lastWanted(); n++) {
    if (gone || !pdf) return
    wanted.add(n)
    await sizeOf(n)
    await nextTick()
  }
  const width = els[0].clientWidth
  // Nei test (e prima che il browser impagini) la larghezza è zero: non c'è niente da disegnare.
  if (width <= 0) return
  for (const n of [...drawn]) {
    if (wanted.has(n)) continue
    // Liberare il canvas restituisce la memoria: una dispensa intera disegnata tutta non ci starebbe.
    const canvas = els[n - 1]?.querySelector('canvas')
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
    drawn.delete(n)
  }
  for (const n of wanted) {
    if (drawn.has(n) || !pdf) continue
    const canvas = els[n - 1]?.querySelector('canvas')
    if (!canvas) continue
    const size = await sizeOf(n)
    await pdf.renderPage(n, canvas, renderScale(width, size.width, size.height, window.devicePixelRatio))
    drawn.add(n)
  }
}

/** Scorrendo: si aggiorna la pagina in vista, si disegna quel che serve e si salva dove si è arrivati. */
function onScroll(): void {
  const now = pageAtTop()
  if (now === page.value) return
  page.value = now
  void draw(drawNearby)
  savePage(now)
}

/** Porta in vista la pagina `n` muovendo SOLO l'elenco delle pagine (mai scrollIntoView: porterebbe via la barra in alto, spec §7.5). */
function scrollToPage(n: number): void {
  if (box.value) box.value.scrollTop = topOf(n)
}

/* ---------- Schermo intero ---------- */

/**
 * Fa stare la pagina intera nello schermo, qualunque sia la forma del PDF e l'orientamento del telefono:
 * si lega al lato che tocca per primo e l'altro viene di conseguenza (spec §7.5).
 */
async function fitFullPage(): Promise<void> {
  if (!pdf) return
  // La forma è quella della pagina mostrata, non della prima: un PDF con una tavola orizzontale in mezzo
  // deve avere la sua, non quella della pagina 1. sizeOf la impara e la ricorda.
  await sizeOf(page.value)
  const rect = fullBox.value?.getBoundingClientRect()
  if (!rect) return
  boxSize.value = { width: rect.width, height: rect.height }
}

/** Disegna la pagina a schermo intero alla grandezza che ci sta. */
async function drawFullPage(): Promise<void> {
  const canvas = fullCanvas.value
  if (!pdf || !canvas) return
  await fitFullPage()
  if (fullSize.value.width <= 0) return
  const size = await sizeOf(page.value)
  await pdf.renderPage(page.value, canvas, renderScale(fullSize.value.width, size.width, size.height, window.devicePixelRatio))
}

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
  fullZoom.value = 1
  wake()
}

async function enterFull(): Promise<void> {
  full.value = true
  wake()
  await enterFullscreen()
  // La pagina si misura quando lo schermo intero esiste già.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (gone) return
  await draw(drawFullPage)
}

/** Esce dallo schermo intero. Spariti i comandi, il primo tocco li riaccende e basta: altrimenti si uscirebbe per sbaglio (spec §7.5). */
async function exitFull(): Promise<void> {
  if (idle.value) {
    wake()
    return
  }
  full.value = false
  unzoom()
  clearTimeout(idleTimer)
  await exitFullscreen()
  // Si resta sulla stessa pagina: si scorre SOLO l'elenco delle pagine.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (gone) return
  scrollToPage(page.value)
  await draw(drawNearby)
}

/** Cambia pagina a schermo intero: l'ingrandimento torna a posto e la pagina nuova si disegna. */
function turnTo(n: number): void {
  page.value = n
  unzoom()
  savePage(n)
  void draw(drawFullPage)
}

// Il gesto che gira pagina: parte dentro la pagina, e con la pagina ingrandita è spento (allora un dito la sposta).
const turn = usePageTurn(wrap, {
  pageCount: () => pageCount.value,
  page: () => page.value,
  enabled: () => full.value && !zoomed.value,
  onTurn: turnTo,
})

/** Dove il dito ha appoggiato, per sapere se quello che segue è un tocco o la coda di un trascinamento. */
let downAt: number | null = null
function onFullPointerdown(e: PointerEvent): void {
  wake()
  onPointerdown(e)
  downAt = e.clientX
}
function onFullPointermove(e: PointerEvent): void {
  onPointermove(e)
}
function onFullPointerup(e: PointerEvent): void {
  onPointerup(e)
  // Un trascinamento si porta dietro un clic: non deve valere come tocco, o due pagine girate
  // in fretta farebbero scattare il doppio tocco e ingrandirebbero la pagina (come nel mockup).
  if (downAt !== null && Math.abs(e.clientX - downAt) > TAP_TOLERANCE) lastTap = 0
  downAt = null
}

/** Due tocchi vicini ingrandiscono, o rimettono a posto se si era già ingrandito. */
let lastTap = 0
function onFullClick(e: MouseEvent): void {
  const now = Date.now()
  if (now - lastTap < DOUBLE_TAP_MS) {
    lastTap = 0
    // Anche il doppio tocco ingrandisce attorno al punto toccato, non verso un angolo.
    if (zoomed.value) unzoom()
    else void zoomAttorno(afferra(e.clientX, e.clientY), e.clientX, e.clientY, FULL_ZOOM)
    return
  }
  lastTap = now
}

/* Girando il telefono la pagina si rimisura: si resta sulla stessa e si continua a vederla intera. */
function onResize(): void {
  if (!full.value) return
  void draw(drawFullPage)
}

/* ---------- Caricamento ---------- */

onMounted(async () => {
  window.addEventListener('resize', onResize)
  let doc: Document | undefined
  try {
    doc = await repo.getDocument(documentId)
    if (gone) return
    if (doc?.kind !== 'pdf') {
      layers.close()
      return
    }
    name.value = doc.name
    pdf = await openPdf(await documentSource(doc.fileName))
  } catch (err) {
    // Si è già usciti: non c'è più niente da chiudere, e il livello in cima è di un'altra schermata.
    if (gone) return
    console.error(err)
    snackbar.show('Questo PDF non si apre.')
    layers.close()
    return
  }
  if (gone) {
    pdf.close()
    pdf = null
    return
  }
  pageCount.value = pdf.pageCount
  // Una scheda può indicare una pagina che non esiste (backup, file reimportato più corto): si riparte da 1,
  // non dall'ultima pagina — portare l'utente in fondo a un PDF che non ha mai letto sarebbe peggio.
  const start = doc.lastPage >= 1 && doc.lastPage <= pdf.pageCount ? doc.lastPage : 1
  page.value = start
  savedPage = start
  await sizeOf(start)
  if (gone) return
  // Aspetta che le pagine siano nel documento, poi va a quella giusta e disegna.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (gone) return
  scrollToPage(start)
  await drawNearby()
})

onUnmounted(() => {
  gone = true
  clearTimeout(idleTimer)
  clearTimeout(zoomTimer)
  window.removeEventListener('resize', onResize)
  // Le barre di sistema tornano anche se si esce dal lettore mentre si è a schermo intero.
  if (full.value) void exitFullscreen()
  pdf?.close()
  pdf = null
})

/**
 * Cambiando ingrandimento le pagine vanno ridisegnate alla nuova grandezza, ma `zoom` cambia a ogni
 * movimento delle dita: si aspetta che la pizzicata sia finita, altrimenti partirebbero decine di disegni.
 * Nel frattempo il CSS allarga le pagine già disegnate, che restano visibili, solo più sgranate.
 */
let zoomTimer: ReturnType<typeof setTimeout> | undefined
// A schermo intero l'ingrandimento cambia solo la trasformazione: la pagina si ridisegna alla fine, più nitida.
watch(fullZoom, () => {
  clearTimeout(zoomTimer)
  zoomTimer = setTimeout(() => void draw(drawFullPage), ZOOM_REDRAW_MS)
})
watch(zoom, () => {
  clearTimeout(zoomTimer)
  zoomTimer = setTimeout(() => {
    drawn.clear()
    void draw(drawNearby)
  }, ZOOM_REDRAW_MS)
})

/*
 * Lo zoom con due dita, sia nell'elenco sia a schermo intero (spec §7.4 e §7.5): due puntatori allargano
 * o stringono la pagina; con un dito si scorre, o si gira pagina, come sempre.
 * Il conto sta in core/pdfRender.ts, smorzato: un rapporto diretto rende il gesto nervoso.
 */
const pointers = new Map<number, { x: number; y: number }>()
let pinch: { distance: number; zoom: number; presa: Presa | null } | null = null
/** Il punto della pagina che si sta tenendo: dove stanno le dita e dove sta la pagina nel momento in cui la prendono. */
interface Presa {
  x: number
  y: number
  pagina: DOMRect
}

/** La distanza tra i due diti. */
function spread(): number {
  const [a, b] = [...pointers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** L'ingrandimento su cui agisce il pizzicare: quello della pagina sola a schermo intero, altrimenti quello dell'elenco. */
const zoomRef = () => (full.value ? fullZoom : zoom)

/** Il punto a metà tra le due dita. */
function midpoint(): { x: number; y: number } {
  const [a, b] = [...pointers.values()]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** Quello che cresce ingrandendo: la pagina sola a schermo intero, altrimenti l'elenco delle pagine. */
const growing = () => (full.value ? fullPageEl.value : pagesEl.value)

/** Prende il punto (x, y) della pagina com'è adesso. */
function afferra(x: number, y: number): Presa | null {
  const el = growing()
  return el ? { x, y, pagina: el.getBoundingClientRect() } : null
}

/**
 * Cambia l'ingrandimento e riporta sotto le dita, che ora stanno in (x, y), il punto che avevano preso.
 * Senza, la pagina crescerebbe dal suo angolo in alto a sinistra. Il conto riparte sempre dalla presa e non dal passo
 * prima: finché la pagina sta tutta nello schermo non c'è niente da scorrere e il punto si sposta un po', ma appena
 * esce torna sotto le dita invece di portarsi dietro lo scarto.
 */
async function zoomAttorno(presa: Presa | null, x: number, y: number, z: number): Promise<void> {
  zoomRef().value = z
  // Il nuovo ingrandimento è nel documento al prossimo giro di Vue, prima dell'evento dopo.
  await nextTick()
  const scorre = full.value ? fullScroll.value : box.value
  const dopo = growing()?.getBoundingClientRect()
  if (!presa || !scorre || !dopo) return
  const { pagina } = presa
  scorre.scrollLeft += anchorShift(presa.x, { start: pagina.left, size: pagina.width }, { start: dopo.left, size: dopo.width }, x)
  scorre.scrollTop += anchorShift(presa.y, { start: pagina.top, size: pagina.height }, { start: dopo.top, size: dopo.height }, y)
}

function onPointerdown(e: PointerEvent): void {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size !== 2) return
  const { x, y } = midpoint()
  pinch = { distance: spread(), zoom: zoomRef().value, presa: afferra(x, y) }
}

function onPointermove(e: PointerEvent): void {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size !== 2 || !pinch) return
  const { x, y } = midpoint()
  void zoomAttorno(pinch.presa, x, y, pinchZoom(pinch.zoom, pinch.distance, spread()))
}

function onPointerup(e: PointerEvent): void {
  pointers.delete(e.pointerId)
  if (pointers.size < 2) pinch = null
}
</script>

<template>
  <section class="screen" aria-label="Lettore">
    <TopBar :title="name" nav="back" @nav="layers.close()">
      <button class="icon-btn" aria-label="Schermo intero" @click="enterFull"><span class="ms" aria-hidden="true">fullscreen</span></button>
    </TopBar>
    <div
      ref="box"
      class="reader"
      :data-page="page"
      @scroll="onScroll"
      @pointerdown="onPointerdown"
      @pointermove="onPointermove"
      @pointerup="onPointerup"
      @pointercancel="onPointerup"
    >
      <div ref="pagesEl" class="pages" :style="{ width: `${zoom * 100}%` }">
        <div v-for="n in pageCount" :key="n" ref="pageEls" class="page" :style="pageStyle(n)"><canvas></canvas></div>
      </div>
    </div>

    <!-- Schermo intero: una pagina alla volta, sopra tutto il resto -->
    <div v-if="full" ref="fullBox" class="full" :class="{ zoomed }">
      <!-- La pagina riempie la larghezza: se viene più alta dello schermo, qui dentro si scorre. -->
      <div ref="fullScroll" class="fullScroll" :style="scrollStyle">
        <div
          ref="wrap"
          class="sheetWrap"
          :style="wrapStyle"
          @pointerdown="onFullPointerdown"
          @pointermove="onFullPointermove"
          @pointerup="onFullPointerup"
          @pointercancel="onFullPointerup"
          @click="onFullClick"
        >
          <div ref="fullPageEl" class="page full-page" :style="fullPageStyle"><canvas ref="fullCanvas"></canvas></div>
        </div>
      </div>
      <div class="arrow l" :class="{ show: arrowShown === 'l' }" aria-hidden="true"><span class="ms">{{ arrowGlyph }}</span></div>
      <div class="arrow r" :class="{ show: arrowShown === 'r' }" aria-hidden="true"><span class="ms">{{ arrowGlyph }}</span></div>
      <!-- I comandi stanno sopra la pagina, dentro una cornice grande come il foglio che si vede. -->
      <div class="pageFrame" :style="frameStyle">
        <!-- «Riduci» non sparisce mai: da uno stato in cui si entra si deve poter uscire con un comando visibile (dal mockup) -->
        <button v-if="zoomed" class="zoomTag" @click="unzoom"><span class="ms" aria-hidden="true">zoom_out</span>Riduci</button>
        <div class="fullBar" :class="{ idle }">
          <span class="pgCount">{{ page }} / {{ pageCount }}</span>
          <button class="fullBtn" aria-label="Torna allo schermo normale" @click="exitFull">
            <span class="ms" aria-hidden="true">fullscreen_exit</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Le pagine scorrono in verticale; ingrandite, si scorre anche di lato */
.reader{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:var(--surface-c-highest);padding:12px 0 24px;touch-action:pan-x pan-y}
.pages{margin:0 auto}
.page{position:relative;margin:0 auto 12px;width:94%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);overflow:hidden}
.page canvas{display:block;width:100%;height:100%}

/* Schermo intero: la pagina riempie la larghezza, su fondo nero; se è più alta dello schermo, si scorre */
.full{position:absolute;inset:0;z-index:40;background:#000;overflow:hidden}
.full .page{margin:0;width:auto;box-shadow:none}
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
.pageFrame > *{pointer-events:auto}
/* I comandi: spariscono da soli, tornano a un tocco; spariti non ricevono tocchi */
.fullBar{position:absolute;right:14px;bottom:14px;display:flex;align-items:center;gap:10px;transition:opacity .3s}
.fullBar.idle{opacity:0;pointer-events:none}
/* Sopra il foglio bianco servono sfondi scuri e densi: al 55% il bianco sotto li schiariva troppo e il testo si leggeva male. */
.pgCount{padding:5px 11px;border-radius:14px;background:rgba(0,0,0,.7);color:#fff;font:500 13px/18px Roboto}
.fullBtn{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:rgba(0,0,0,.7);color:#fff}
.fullBtn:active{background:rgba(0,0,0,.86)}
.zoomTag{position:absolute;left:14px;bottom:14px;height:36px;padding:0 14px 0 10px;display:flex;align-items:center;gap:6px;border-radius:18px;background:rgba(0,0,0,.7);color:#fff;font:500 13px/18px Roboto}
.zoomTag .ms{font-size:18px}
.zoomTag:active{background:rgba(0,0,0,.86)}
</style>
