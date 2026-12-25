<!--
  Le immagini a schermo intero, una alla volta (spec Immagini §7.6): si apre toccando una riga di «Immagini» e si scorrono quelle
  dell'elenco com'era in quel momento. Gesto, zoom e comandi sono quelli comuni di FullscreenPager.vue; qui stanno il caricamento
  dell'immagine mostrata, il messaggio se non si apre e le barre di sistema, nascoste finché si è qui.
  Quelle riservate proteggono lo schermo e si richiudono dopo più di un minuto fuori dall'app.
  La monta App.vue sul livello 'viewer'; quali immagini scorrere lo dice ui/viewer.ts.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { enterFullscreen, exitFullscreen } from '../../platform/fullscreen'
import { type ImageSource, imageSource } from '../../platform/images'
import FullscreenPager from '../components/FullscreenPager.vue'
import { useLayers } from '../layers'
import { useRelock, useSecureScreen } from '../reserved'
import { useViewer } from '../viewer'

/** Sotto questa altezza la cornice dei comandi non scende: con un'immagine bassa e larga il nome e il pulsantino si coprirebbero. */
const MIN_FRAME = 128

const layers = useLayers()
const viewer = useViewer()
const pager = useTemplateRef<InstanceType<typeof FullscreenPager>>('pager')
/** L'<img> in pagina: i suoi eventi contano, quelli di un'immagine già tolta no. */
const pic = useTemplateRef<HTMLImageElement>('pic')

// Fissate all'apertura: riaprendo si rimonta tutto.
const items = viewer.items.value
const reserved = viewer.reserved.value
useSecureScreen(() => reserved)
useRelock(() => reserved, () => layers.closeFrom('viewer'))
/** Quella mostrata, da 1. */
const page = shallowRef(viewer.start.value)
const item = computed(() => items[page.value - 1])

/** L'indirizzo dell'immagine mostrata; null finché non arriva, così la precedente non resta sotto il nome della nuova. */
const url = shallowRef<string | null>(null)
/** Vero quando l'immagine si è caricata: prima non si vede, o comparirebbe schiacciata nella forma di quella precedente. */
const loaded = shallowRef(false)
const broken = shallowRef(false)
/** La forma dell'ultima immagine caricata: resta finché non si sa quella della prossima. */
const lastRatio = shallowRef(1)
/** Il messaggio di un'immagine che non si apre vuole il suo spazio: un quadrato. */
const ratio = computed(() => (broken.value ? 1 : lastRatio.value))

let source: ImageSource | null = null
/** Vero dopo l'uscita: un indirizzo che arriva tardi si libera e basta. */
let gone = false

function release(): void {
  source?.release()
  source = null
}

/** Carica l'immagine mostrata. Scorrendo in fretta la risposta può arrivare quando se ne guarda già un'altra: allora si butta. */
async function load(): Promise<void> {
  const wanted = item.value
  release()
  url.value = null
  loaded.value = false
  broken.value = false
  try {
    const found = await imageSource(wanted.fileName)
    if (gone || item.value !== wanted) {
      found.release()
      return
    }
    source = found
    url.value = found.url
  } catch (err) {
    console.error(err)
    if (item.value === wanted) broken.value = true
  }
}
watch(item, load, { immediate: true })

/**
 * Il browser finisce di caricare anche un <img> già tolto dalla pagina, e ne manda gli eventi: scorrendo in fretta darebbero
 * all'immagine nuova la forma, o l'errore, di quella prima.
 */
function onLoad(e: Event): void {
  if (e.target !== pic.value) return
  const { naturalWidth, naturalHeight } = e.target as HTMLImageElement
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    fail()
    return
  }
  lastRatio.value = naturalHeight / naturalWidth
  loaded.value = true
}
function onError(e: Event): void {
  if (e.target === pic.value) fail()
}
function fail(): void {
  release()
  url.value = null
  broken.value = true
}

onMounted(async () => {
  await enterFullscreen()
  // Lo schermo si misura quando le barre di sistema se ne sono andate.
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (!gone) pager.value?.measure()
})
onUnmounted(() => {
  gone = true
  release()
  void exitFullscreen()
})
</script>

<template>
  <section class="screen viewer" aria-label="Immagine a schermo intero">
    <FullscreenPager
      ref="pager"
      :page="page"
      :count="items.length"
      :ratio="ratio"
      :name="item.name"
      :min-frame="MIN_FRAME"
      from-top
      exit-label="Torna all'elenco"
      @turn="page = $event"
      @exit="layers.close()"
    >
      <div v-if="broken" class="broken"><span class="ms" aria-hidden="true">broken_image</span>Questa immagine non si apre.</div>
      <!-- La chiave: ogni immagine ha il suo <img>, così onLoad e onError sanno di quale sono gli eventi. -->
      <img v-else-if="url" ref="pic" :key="page" class="pic" :class="{ shown: loaded }" :src="url" :alt="item.name" draggable="false" @load="onLoad" @error="onError" />
    </FullscreenPager>
  </section>
</template>

<style scoped>
.viewer{background:#000}
/* Bianco dietro: un PNG trasparente con scritte nere sul nero non si leggerebbe. Il dito lo riceve lo schermo intero, non l'immagine. */
.pic{display:block;width:100%;height:100%;background:#fff;opacity:0;pointer-events:none;user-select:none;-webkit-user-drag:none;-webkit-touch-callout:none}
.pic.shown{opacity:1}
.broken{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;color:#fff;font:400 16px/24px Roboto;text-align:center}
.broken .ms{font-size:48px}
</style>
