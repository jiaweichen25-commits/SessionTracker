<!--
  Il lettore di un PDF, fuori dallo schermo intero: le pagine una sotto l'altra, che si scorrono (spec §7.4).
  In alto Indietro, il nome del PDF e il pulsante dello schermo intero (l'icona a quattro angoli).
  Riapre il PDF alla pagina in cui eri e, mentre scorri, salva quella raggiunta.
  Si disegnano solo le pagine vicine a quella in vista: una dispensa intera tutta su canvas finirebbe la memoria.
  Lo monta App.vue sul livello 'reader'; quale PDF leggere lo dice ui/reader.ts.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import type { Document } from '../../core/model'
import { readDocument } from '../../platform/documentFiles'
import { type OpenPdf, openPdf } from '../../platform/pdf'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'

/** `documentId`: il PDF da leggere. */
const { documentId } = defineProps<{ documentId: string }>()

/** Quante schermate prima e dopo quella in vista tenere disegnate. */
const RENDER_MARGIN = 1
/** Fin dove si può ingrandire con due dita. */
const MAX_ZOOM = 3
/** La forma di una pagina A4, usata come segnaposto finché PDF.js non dice la misura vera. */
const A4_RATIO = 1.414

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()

const name = shallowRef('')
const pageCount = shallowRef(0)
/** La pagina in vista, da 1. */
const page = shallowRef(1)
/** L'ingrandimento con due dita: 1 = pagina larga quanto lo schermo. */
const zoom = shallowRef(1)
/** Quanto è alta una pagina rispetto alla sua larghezza, letta dal PDF; finché non si sa, quella di un A4. */
const ratio = shallowRef(A4_RATIO)

const box = useTemplateRef<HTMLElement>('box')
const pageEls = useTemplateRef<HTMLElement[]>('pageEls')

let pdf: OpenPdf | null = null
/** Vero dopo che la schermata è stata chiusa: il caricamento, che è asincrono, si ferma invece di scrivere su un componente che non c'è più. */
let gone = false
/** Le pagine già disegnate, per non rifarle a ogni scorrimento. */
const drawn = new Set<number>()
/** La pagina salvata per ultima: non si riscrive la stessa. */
let savedPage = 1

const pageStyle = computed(() => ({ aspectRatio: `1 / ${ratio.value}` }))

/** La pagina che occupa l'alto della finestra: l'ultima che comincia prima della riga di scorrimento. */
function pageAtTop(): number {
  const els = pageEls.value
  const top = box.value?.scrollTop ?? 0
  if (!els?.length) return page.value
  let found = 1
  for (let i = 0; i < els.length; i++) {
    if (els[i].offsetTop <= top + 1) found = i + 1
  }
  return found
}

/** Disegna le pagine vicine a quella in vista e libera quelle lontane. */
async function drawNearby(): Promise<void> {
  const els = pageEls.value
  const el = box.value
  if (!pdf || !els?.length || !el) return
  const width = els[0].clientWidth
  // Nei test (e prima che il browser impagini) la larghezza è zero: non c'è niente da disegnare.
  if (width <= 0) return
  const first = Math.max(1, page.value - RENDER_MARGIN - 1)
  const last = Math.min(pageCount.value, page.value + RENDER_MARGIN + 1)
  const wanted = new Set<number>()
  for (let n = first; n <= last; n++) wanted.add(n)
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
    if (drawn.has(n)) continue
    const canvas = els[n - 1]?.querySelector('canvas')
    if (!canvas) continue
    const size = await pdf.pageSize(n)
    const scale = (width * (window.devicePixelRatio || 1)) / size.width
    await pdf.renderPage(n, canvas, scale)
    drawn.add(n)
  }
}

/** Scorrendo: si aggiorna la pagina in vista, si disegna quel che serve e si salva dove si è arrivati. */
function onScroll(): void {
  const now = pageAtTop()
  if (now === page.value) return
  page.value = now
  void drawNearby()
  if (now !== savedPage) {
    savedPage = now
    void repo.updateDocument(documentId, { lastPage: now })
  }
}

/** Porta in vista la pagina `n` muovendo SOLO l'elenco delle pagine (mai scrollIntoView: porterebbe via la barra in alto, spec §7.5). */
function scrollToPage(n: number): void {
  const el = pageEls.value?.[n - 1]
  if (el && box.value) box.value.scrollTop = el.offsetTop
}

/* Carica la scheda, legge il file, apre il PDF e si mette alla pagina in cui si era. */
onMounted(async () => {
  let doc: Document | undefined
  try {
    doc = await repo.getDocument(documentId)
    if (!doc) {
      layers.close()
      return
    }
    name.value = doc.name
    pdf = await openPdf(await readDocument(doc.fileName))
  } catch (err) {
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
  const size = await pdf.pageSize(1)
  if (gone) return
  if (size.width > 0) ratio.value = size.height / size.width
  // Aspetta che le pagine siano nel documento, poi va a quella giusta e disegna.
  await new Promise(resolve => requestAnimationFrame(resolve))
  scrollToPage(start)
  await drawNearby()
})

onUnmounted(() => {
  gone = true
  pdf?.close()
  pdf = null
})

// Cambiando ingrandimento le pagine vanno ridisegnate alla nuova grandezza.
watch(zoom, () => {
  drawn.clear()
  void drawNearby()
})

/* Lo zoom con due dita: due puntatori sullo schermo allargano o stringono le pagine; con un dito si scorre come sempre. */
const pointers = new Map<number, { x: number; y: number }>()
let pinch: { distance: number; zoom: number } | null = null

/** La distanza tra i due diti. */
function spread(): number {
  const [a, b] = [...pointers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function onPointerdown(e: PointerEvent): void {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 2) pinch = { distance: spread(), zoom: zoom.value }
}

function onPointermove(e: PointerEvent): void {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size !== 2 || !pinch || pinch.distance === 0) return
  zoom.value = Math.min(MAX_ZOOM, Math.max(1, (pinch.zoom * spread()) / pinch.distance))
}

function onPointerup(e: PointerEvent): void {
  pointers.delete(e.pointerId)
  if (pointers.size < 2) pinch = null
}
</script>

<template>
  <section class="screen" aria-label="Lettore">
    <TopBar :title="name" nav="back" @nav="layers.close()">
      <button class="icon-btn" aria-label="Schermo intero"><span class="ms" aria-hidden="true">fullscreen</span></button>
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
      <div class="pages" :style="{ width: `${zoom * 100}%` }">
        <div v-for="n in pageCount" :key="n" ref="pageEls" class="page" :style="pageStyle"><canvas></canvas></div>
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
</style>
