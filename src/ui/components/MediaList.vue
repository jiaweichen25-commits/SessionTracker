<!--
  L'elenco di un tipo di media importato, dal più recente: la barra, i chip che filtrano per categoria, l'avanzamento dell'import,
  le righe (segno e nome della categoria, un dato del tipo, data di import) e il «+». Lo usano le schermate «Leggere» (PDF), «Immagini», «Audio» e «Video».
  Un tocco apre la riga, tenerla premuta apre il pannello per rinominare, cambiare categoria o eliminare. Una riga il cui file
  non c'è più dice «File mancante» e non si apre: succede dopo l'import di un backup fatto su un altro telefono (spec Leggere §7.2).
  Una riservata ha lo scudo nella riga e il chip «Riservata» che le raccoglie; per aprirla e per modificarla serve impronta o PIN.
-->
<script setup lang="ts" generic="K extends DocumentKind">
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { Category, DocumentKind, DocumentOf } from '../../core/model'
import { lockAvailable } from '../../platform/deviceLock'
import { type LayerName, useLayers } from '../layers'
import { type ImportTarget, useMediaImport } from '../mediaImport'
import { useRepo } from '../repo'
import { askUnlock, RESERVED } from '../reserved'
import { useDocumentSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'
import { useLongPress } from '../useLongPress'
import CategoryMark from './CategoryMark.vue'
import EmptyState from './EmptyState.vue'
import Fab from './Fab.vue'
import TopBar from './TopBar.vue'

const { kind, today } = defineProps<{
  /** Che cosa elenca: 'pdf', 'image', 'audio' o 'video'. */
  kind: K
  /** La data di oggi: decide come scrivere la data di import (con l'anno solo se non è quello in corso). */
  today: DateKey
  /** Il titolo nella barra, e il nome della schermata per lo screen reader. */
  title: string
  /** Il chip che toglie il filtro: «Tutti» o «Tutte». */
  all: string
  /** Cosa fa il «+», per lo screen reader. */
  addLabel: string
  /** Il messaggio di chi tocca una riga senza il suo file. */
  missingText: string
  /** Lo stato vuoto, senza filtro. */
  empty: { icon: string; title: string; text: string }
  /** Il titolo dello stato vuoto quando un filtro è attivo. */
  emptyFiltered: string
  /** Il dato proprio di questo tipo, tra la categoria e la data: le pagine di un PDF, la durata di un audio o di un video. Con null la riga non ce l'ha. */
  meta?: (doc: DocumentOf<K>) => string | null
  /** Vero per la riga che mostra lo slot `status`: l'audio che si sta ascoltando. */
  hasStatus?: (doc: DocumentOf<K>) => boolean
}>()

const emit = defineEmits<{
  /** Toccato il «+»: `target` dice dove entrano i file, secondo il filtro attivo. */
  add: [target: ImportTarget]
  /**
   * Toccata una riga che ha il suo file, dopo impronta o PIN se è riservata; `present` sono le righe visibili che ce l'hanno, nell'ordine
   * dell'elenco, e del suo stesso gruppo: scorrendo da una normale non si arriva mai a una riservata.
   */
  open: [doc: DocumentOf<K>, present: DocumentOf<K>[]]
}>()

const slots = defineSlots<{
  /** A sinistra delle scritte: l'anteprima di un'immagine o di un video. */
  lead?(props: { doc: DocumentOf<K>; missing: boolean }): unknown
  /** In testa alla riga di supporto, dove `hasStatus` è vero: «In ascolto» o «In pausa». */
  status?(): unknown
}>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
// Il pannello del documento: rinomina, categoria, elimina. Si apre tenendo premuta la riga.
const documentSheet = useDocumentSheet()
// Le schede; null finché il database non risponde (intanto niente stato vuoto).
const documents = useLiveQuery(() => repo.documents(kind), null as DocumentOf<K>[] | null)
// Le categorie di questa sezione, per il filtro e per il segno nelle righe.
const categories = useLiveQuery(() => repo.categories(kind), [] as Category[])
/** Il filtro: null = "Tutti", RESERVED = «Riservata», altrimenti l'id di una categoria. Riparte da "Tutti" ogni volta che la schermata si apre (si rimonta). */
const filter = shallowRef<string | null>(null)
// Se la categoria del filtro viene eliminata, il filtro torna a "Tutti". «Riservata» non si elimina.
watch(categories, list => {
  if (filter.value && filter.value !== RESERVED && !list.some(c => c.id === filter.value)) filter.value = null
})

// I file presenti e l'import in corso: condivisi, perché una copia continua anche uscendo da qui (ui/mediaImport.ts).
const media = useMediaImport()
const { files, progress } = media
onMounted(() => media.refresh(repo))

const filterChips = computed(() => categories.value.map(c => ({ id: c.id, name: c.name, shape: c.shape, colorIndex: c.colorIndex, pressed: filter.value === c.id })))

/** Una riga dell'elenco. */
interface Row {
  id: string
  doc: DocumentOf<K>
  category: Category | null
  date: string
  /** Vero se il file non c'è più. Finché i file non si sono letti vale falso. */
  missing: boolean
}

/** Le righe da disegnare; null finché il database non risponde. */
const rows = computed<Row[] | null>(() => {
  if (!documents.value) return null
  const byId = new Map(categories.value.map(c => [c.id, c]))
  return documents.value
    .filter(d => filter.value === null || (filter.value === RESERVED ? d.reserved : d.categoryId === filter.value))
    .map(d => ({
      id: d.id,
      doc: d,
      category: (d.categoryId && byId.get(d.categoryId)) || null,
      date: noteDate(d.createdAt, today),
      missing: files.value !== null && !files.value.has(d.fileName),
    }))
})

// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
const content = useTemplateRef<HTMLElement>('content')
/** La schermata che mostra ogni tipo di documento. */
const SCREEN = { pdf: 'read', image: 'images', audio: 'audio', video: 'video' } as const satisfies Record<DocumentKind, LayerName>
/** Vero se questa schermata è ancora in cima: se intanto si è aperto altro («Nuova immagine»), non ci si apre niente sopra. */
const onTop = (): boolean => layers.stack.value.at(-1) === SCREEN[kind]
/** Tenendo premuta una riga si apre il suo pannello; di una riservata dopo impronta o PIN, perché da lì si può togliere la protezione. */
async function editRow(id: string): Promise<void> {
  const doc = documents.value?.find(d => d.id === id)
  if (doc?.reserved && !(await askUnlock(`Modifica «${doc.name}»`))) return
  if (onTop()) documentSheet.open(id, kind)
}
// Se la lista scorre, non è più una pressione lunga.
const press = useLongPress({ onLongPress: editRow, scroller: () => content.value })
// Animazione delle righe (useFlip): quando le schede cambiano, le righe ([data-id]) scivolano al nuovo posto.
useFlip(pane, rows)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/** Il «+»: con un import in corso, anche di un'altra sezione, lo dice e basta. Altrimenti i file entrano nella categoria del filtro; dal filtro «Riservata» entrano riservati, e senza blocco schermo non si può. */
async function add(): Promise<void> {
  if (media.busy.value) snackbar.show("Un'importazione è già in corso.")
  else if (filter.value !== RESERVED) emit('add', { categoryId: filter.value, reserved: false })
  else if (await lockAvailable()) emit('add', { categoryId: null, reserved: true })
  else snackbar.show('Imposta un blocco schermo per importare file riservati')
}

/** Un tocco apre la riga, una riservata dopo impronta o PIN; una riga senza il suo file non si apre e lo dice. */
async function openRow(row: Row, missingText: string): Promise<void> {
  // Il clic che segue una pressione lunga non deve aprire anche la riga.
  if (press.swallowClick()) return
  if (row.missing) {
    snackbar.show(missingText)
    return
  }
  if (row.doc.reserved && !((await askUnlock(`Apri «${row.doc.name}»`)) && onTop())) return
  emit('open', row.doc, (rows.value ?? []).filter(r => !r.missing && r.doc.reserved === row.doc.reserved).map(r => r.doc))
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" :aria-label="title">
    <TopBar :title="title" nav="back" @nav="layers.close()" />
    <div ref="content" class="content" @scroll="onScroll">
      <div class="chips filter" role="group" aria-label="Filtra per categoria">
        <button class="chip" :aria-pressed="filter === null" @click="filter = null"><span class="ms chk" aria-hidden="true">check</span>{{ all }}</button>
        <button class="chip" :aria-pressed="filter === RESERVED" @click="filter = RESERVED">
          <span class="ms chk" aria-hidden="true">check</span><span class="ms special" aria-hidden="true">shield_lock</span>Riservata
        </button>
        <button v-for="c in filterChips" :key="c.id" class="chip" :aria-pressed="c.pressed" @click="filter = c.id">
          <span class="ms chk" aria-hidden="true">check</span><CategoryMark :shape="c.shape" :color-index="c.colorIndex" />{{ c.name }}
        </button>
      </div>
      <div v-if="progress !== null" class="prog" :class="{ stoppable: progress.cancel }">
        <div>
          Importazione in corso… <span>{{ progress.label }}</span>
          <div class="prog-bar"><i :style="{ width: `${progress.fraction * 100}%` }"></i></div>
        </div>
        <button v-if="progress.cancel" class="btn text" @click="progress.cancel()">Annulla</button>
      </div>
      <div ref="pane" class="pane">
        <ul v-if="rows && rows.length > 0" class="list">
          <li v-for="row in rows" :key="row.id" class="row" :data-id="row.id">
            <button
              class="row-main"
              :class="{ led: slots.lead }"
              aria-description="Tieni premuto per rinominare, cambiare categoria o eliminare"
              @click="openRow(row, missingText)"
              @pointerdown="press.onPointerdown($event, row.id)"
              @pointermove="press.onPointermove"
              @pointerup="press.onPointerup"
              @pointercancel="press.onPointercancel"
              @contextmenu="press.onContextmenu($event, row.id)"
              @keydown="press.onKeydown($event, row.id)"
            >
              <slot name="lead" :doc="row.doc" :missing="row.missing" />
              <span class="row-text">
                <span class="headline"><span>{{ row.doc.name }}</span></span>
                <span class="supporting">
                  <template v-if="hasStatus?.(row.doc)">
                    <span class="meta status"><slot name="status" /></span>
                    <span aria-hidden="true">·</span>
                  </template>
                  <template v-if="row.doc.reserved">
                    <span class="meta reserved"><span class="ms" aria-hidden="true">shield_lock</span>Riservata</span>
                    <span aria-hidden="true">·</span>
                  </template>
                  <template v-if="row.category">
                    <span class="meta"><CategoryMark :shape="row.category.shape" :color-index="row.category.colorIndex" />{{ row.category.name }}</span>
                    <span aria-hidden="true">·</span>
                  </template>
                  <span v-if="row.missing" class="meta missing"><span class="ms" aria-hidden="true">error</span>File mancante</span>
                  <template v-else>
                    <template v-if="meta?.(row.doc)">
                      <span class="meta">{{ meta(row.doc) }}</span>
                      <span aria-hidden="true">·</span>
                    </template>
                    <span class="meta">{{ row.date }}</span>
                  </template>
                </span>
              </span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows && filter !== null" icon="filter_list" :title="emptyFiltered" />
        <EmptyState v-else-if="rows" v-bind="empty" />
      </div>
    </div>
    <Fab :label="addLabel" @click="add" />
  </section>
</template>

<style scoped>
/* La fila del filtro scorre di lato quando i chip non ci stanno */
.filter{flex-wrap:nowrap;overflow-x:auto;margin:0;padding:8px 16px;scrollbar-width:none}
.filter::-webkit-scrollbar{display:none}
.filter .chip{flex:none}
/* Lo scudo di «Riservata», nel colore dei testi secondari, come nelle Note */
.chip .special{font-size:18px;color:var(--on-surface-variant)}
/* Niente menù di Android "copia/seleziona" sulla pressione lunga: la pressione lunga apre il pannello del documento. */
.row-main{padding-left:16px;-webkit-touch-callout:none;user-select:none}
/* Senza niente a sinistra le scritte stanno nella riga come se questo contenitore non ci fosse; con l'anteprima, le stanno accanto */
.row-text{display:contents}
.led{flex-direction:row;align-items:center;justify-content:flex-start;gap:16px;min-height:72px}
.led .row-text{flex:1;min-width:0;display:flex;flex-direction:column}
.led .headline{overflow-wrap:anywhere}
/* Un file sparito: il motivo si legge nella riga, nel colore degli errori (come nel mockup) */
.missing{color:var(--error)}
/* L'audio che si sta ascoltando */
.status{color:var(--primary)}
/* «Importazione in corso…»: una copia pesante ci mette qualche secondo e l'utente deve vederlo (spec §7.3) */
.prog{margin:0 16px 8px;padding:12px 16px;border-radius:12px;background:var(--surface-c)}
/* Con «Annulla» accanto, per i video */
.prog.stoppable{display:flex;align-items:center;gap:8px;padding:8px 4px 8px 16px}
.stoppable>div{flex:1;min-width:0}
.stoppable .btn::after{content:"";position:absolute;inset:-4px 0}
.prog-bar{height:4px;margin-top:8px;border-radius:2px;background:var(--surface-c-highest);overflow:hidden}
.prog-bar i{display:block;height:100%;width:0;background:var(--primary);transition:width .2s linear}
</style>
