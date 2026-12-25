<!--
  Il lettore di un PDF, nelle sue due modalità (spec §7.4 e §7.5).
  Fuori dallo schermo intero: le pagine una sotto l'altra, che si scorrono; in alto Indietro, il nome del PDF
  e il pulsante dello schermo intero (l'icona a quattro angoli, non le frecce oblique).
  A schermo intero: le barre di sistema spariscono e si vede una pagina alla volta, che si gira con il dito. Gesto, zoom e comandi
  sono quelli comuni di FullscreenPager.vue; qui restano il disegno della pagina, quella raggiunta e il ritorno all'elenco.
  Si disegnano solo le pagine vicine a quella in vista: una dispensa intera tutta su canvas finirebbe la memoria.
  Un PDF riservato protegge lo schermo e si richiude dopo più di un minuto fuori dall'app.
  Lo monta App.vue sul livello 'reader'; quale PDF leggere lo dice ui/reader.ts.
-->
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, shallowRef, triggerRef, useTemplateRef, watch } from 'vue'
import type { Document } from '../../core/model'
import { renderScale } from '../../core/pdfRender'
import { serialQueue } from '../../core/serial'
import { documentSource } from '../../platform/documentFiles'
import { enterFullscreen, exitFullscreen } from '../../platform/fullscreen'
import { type OpenPdf, openPdf } from '../../platform/pdf'
import FullscreenPager from '../components/FullscreenPager.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useReader } from '../reader'
import { useRepo } from '../repo'
import { useRelock, useSecureScreen } from '../reserved'
import { useSnackbar } from '../snackbar'
import { usePinchZoom } from '../usePinchZoom'

/** `documentId`: il PDF da leggere. */
const { documentId } = defineProps<{ documentId: string }>()

/** Quante schermate prima e dopo quella in vista tenere disegnate. */
const RENDER_MARGIN = 1
/** Quanto si aspetta, dopo l'ultima pizzicata, prima di ridisegnare le pagine alla nuova grandezza. */
const ZOOM_REDRAW_MS = 180
/** La forma di una pagina A4, usata come segnaposto finché PDF.js non dice la misura vera. */
const A4_RATIO = 1.414

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()

const name = shallowRef('')
const reserved = shallowRef(false)
useSecureScreen(() => reserved.value)
// Si torna all'elenco anche se sopra c'è il lettore degli audio; l'audio continua.
useRelock(() => reserved.value, () => layers.closeFrom('reader'))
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
/** Vero a schermo intero. È condiviso: la barretta dell'audio, che la mette App.vue, lì non c'è. */
const { full } = useReader()
full.value = false
/** Quanto è larga la pagina a schermo intero, compreso l'ingrandimento: lo dice il pager quando chiede di disegnare. */
let fullWidth = 0

const box = useTemplateRef<HTMLElement>('box')
const pageEls = useTemplateRef<HTMLElement[]>('pageEls')
const pagesEl = useTemplateRef<HTMLElement>('pagesEl')
const pager = useTemplateRef<InstanceType<typeof FullscreenPager>>('pager')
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

/** Disegna la pagina a schermo intero, larga `fullWidth`. */
async function drawFullPage(): Promise<void> {
  const canvas = fullCanvas.value
  if (!pdf || !canvas) return
  // La forma è quella della pagina mostrata, non della prima: un PDF con una tavola orizzontale in mezzo
  // deve avere la sua. sizeOf la impara e la ricorda, e il pager dà al foglio la misura giusta.
  const size = await sizeOf(page.value)
  if (!pdf || fullWidth <= 0) return
  await pdf.renderPage(page.value, canvas, renderScale(fullWidth, size.width, size.height, window.devicePixelRatio))
}

/** Il pager chiede di disegnare la pagina, larga così. */
function onRedraw(width: number): void {
  fullWidth = width
  void draw(drawFullPage)
}

async function enterFull(): Promise<void> {
  full.value = true
  await enterFullscreen()
  // La pagina si misura quando lo schermo intero esiste già.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (gone) return
  pager.value?.measure()
}

/** Esce dallo schermo intero. */
async function exitFull(): Promise<void> {
  full.value = false
  await exitFullscreen()
  // Si resta sulla stessa pagina: si scorre SOLO l'elenco delle pagine.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (gone) return
  scrollToPage(page.value)
  await draw(drawNearby)
}

/** Cambia pagina a schermo intero; il pager poi chiede di disegnarla. */
function turnTo(n: number): void {
  page.value = n
  savePage(n)
}

/* ---------- Caricamento ---------- */

onMounted(async () => {
  let doc: Document | undefined
  try {
    doc = await repo.getDocument(documentId)
    if (gone) return
    if (doc?.kind !== 'pdf') {
      layers.close()
      return
    }
    name.value = doc.name
    // Prima di aprire il file: quando compare la prima pagina lo schermo è già protetto.
    reserved.value = doc.reserved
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
  clearTimeout(zoomTimer)
  // Le barre di sistema tornano anche se si esce dal lettore mentre si è a schermo intero.
  if (full.value) {
    full.value = false
    void exitFullscreen()
  }
  pdf?.close()
  pdf = null
})

/**
 * Cambiando ingrandimento le pagine vanno ridisegnate alla nuova grandezza, ma `zoom` cambia a ogni
 * movimento delle dita: si aspetta che la pizzicata sia finita, altrimenti partirebbero decine di disegni.
 * Nel frattempo il CSS allarga le pagine già disegnate, che restano visibili, solo più sgranate.
 */
let zoomTimer: ReturnType<typeof setTimeout> | undefined
watch(zoom, () => {
  clearTimeout(zoomTimer)
  zoomTimer = setTimeout(() => {
    drawn.clear()
    void draw(drawNearby)
  }, ZOOM_REDRAW_MS)
})

// Lo zoom con due dita nell'elenco delle pagine; lo schermo intero ha il suo.
const pinch = usePinchZoom({ zoom, growing: () => pagesEl.value, scroller: () => box.value })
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
      @pointerdown="pinch.onPointerdown"
      @pointermove="pinch.onPointermove"
      @pointerup="pinch.onPointerup"
      @pointercancel="pinch.onPointerup"
    >
      <div ref="pagesEl" class="pages" :style="{ width: `${zoom * 100}%` }">
        <div v-for="n in pageCount" :key="n" ref="pageEls" class="page" :style="pageStyle(n)"><canvas></canvas></div>
      </div>
    </div>

    <!-- Schermo intero: una pagina alla volta, sopra tutto il resto -->
    <FullscreenPager
      v-if="full"
      ref="pager"
      :page="page"
      :count="pageCount"
      :ratio="ratioOf(page)"
      exit-label="Torna allo schermo normale"
      @turn="turnTo"
      @exit="exitFull"
      @redraw="onRedraw"
    >
      <canvas ref="fullCanvas" class="full-canvas"></canvas>
    </FullscreenPager>
  </section>
</template>

<style scoped>
/* Le pagine scorrono in verticale; ingrandite, si scorre anche di lato */
.reader{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:var(--surface-c-highest);padding:12px 0 24px;touch-action:pan-x pan-y}
.pages{margin:0 auto}
.page{position:relative;margin:0 auto 12px;width:94%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);overflow:hidden}
.page canvas{display:block;width:100%;height:100%}
/* A schermo intero il foglio bianco è il canvas stesso: il pager non colora il riquadro */
.full-canvas{display:block;width:100%;height:100%;background:#fff}
</style>
