<!--
  Schermata «Leggere»: i PDF importati, dal più recente, con il segno e il nome della categoria, il numero di pagine
  e la data di import. Si apre dal menù laterale, voce "Leggere". In alto i chip filtrano per categoria dei media;
  un tocco apre il lettore, il FAB importa un PDF dal telefono (copiandolo a pezzi, con l'avanzamento). Una riga il cui file non c'è più dice «File mancante»
  e non si apre: succede dopo l'import di un backup fatto su un altro telefono (spec §7.2).
-->
<script setup lang="ts">
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { Category, Document } from '../../core/model'
import { copyToPrivate, deleteDocuments, documentSource, listDocumentFiles, pickPdf } from '../../platform/documentFiles'
import { openPdf, PdfPasswordError } from '../../platform/pdf'
import CategoryMark from '../components/CategoryMark.vue'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useReader } from '../reader'
import { useRepo } from '../repo'
import { useDocumentSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useLongPress } from '../useLongPress'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** I PDF importati, filtrabili per categoria; un tocco apre il lettore. */
// Prop: `today`, la data di oggi; decide come scrivere la data di import (con l'anno solo se non è quello in corso).
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
// Il pannello del PDF: rinomina, categoria, elimina. Si apre tenendo premuta la riga.
const documentSheet = useDocumentSheet()
// Il lettore: open(id) apre quel PDF sul livello 'reader'.
const reader = useReader()
// Le schede dei PDF; null finché il database non risponde (intanto niente stato vuoto).
const documents = useLiveQuery(() => repo.documents(), null as Document[] | null)
// Le categorie dei media, per il filtro e per il segno nelle righe.
const categories = useLiveQuery(() => repo.categories('media'), [] as Category[])
/** Il filtro: null = "Tutti", altrimenti l'id di una categoria. Riparte da "Tutti" ogni volta che la schermata si apre (si rimonta). */
const filter = shallowRef<string | null>(null)
// Se la categoria del filtro viene eliminata, il filtro torna a "Tutti".
watch(categories, list => {
  if (filter.value && !list.some(c => c.id === filter.value)) filter.value = null
})

/**
 * I file che ci sono davvero nella cartella privata, letti una volta sola all'apertura: `useLiveQuery` rilegge spesso,
 * e un controllo sul filesystem per riga a ogni ridisegno costerebbe troppo (spec §7.2). null = non ancora letti.
 * Da lì in poi lo tiene aggiornato l'import, che sa quali file crea e quali toglie.
 */
const files = shallowRef<Set<string> | null>(null)

onMounted(async () => {
  const presenti = await listDocumentFiles()
  files.value = new Set(presenti)
  // Pulizia al contrario: i file che nessuna scheda nomina più sono avanzi di un import interrotto
  // (l'app mandata in secondo piano a metà copia). Occupano spazio e l'utente non li vede da nessuna parte.
  // Le schede nel Cestino contano: il loro file deve restare finché il Cestino non si svuota.
  const nominati = new Set(await repo.documentFileNames())
  const orfani = presenti.filter(f => !nominati.has(f))
  if (orfani.length > 0) await deleteDocuments(orfani)
})

const filterChips = computed(() => categories.value.map(c => ({ id: c.id, name: c.name, shape: c.shape, colorIndex: c.colorIndex, pressed: filter.value === c.id })))

/** Le righe da disegnare: nome, categoria, pagine e data, oppure «File mancante» se il file non c'è più. */
const rows = computed(() => {
  if (!documents.value) return null
  const byId = new Map(categories.value.map(c => [c.id, c]))
  return documents.value
    .filter(d => filter.value === null || d.categoryId === filter.value)
    .map(d => ({
      id: d.id,
      name: d.name,
      category: (d.categoryId && byId.get(d.categoryId)) || null,
      pages: d.pageCount === 1 ? '1 pagina' : `${d.pageCount} pagine`,
      date: noteDate(d.createdAt, today),
      missing: files.value !== null && !files.value.has(d.fileName),
    }))
})

// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
const content = useTemplateRef<HTMLElement>('content')
// La pressione lunga apre il pannello del PDF; se la lista scorre, non è più una pressione lunga.
const press = useLongPress({ onLongPress: id => documentSheet.open(id), scroller: () => content.value })
// Animazione delle righe (useFlip): quando i PDF cambiano, le righe ([data-id]) scivolano al nuovo posto.
useFlip(pane, rows)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/**
 * L'import in corso: `importing` impedisce due import insieme (un doppio tocco sul «+»),
 * `progress` è la frazione già copiata, null quando non si sta copiando.
 */
const importing = shallowRef(false)
const progress = shallowRef<number | null>(null)

/**
 * Importa un PDF: si decide l'id (che dà il nome al file, mai il nome scelto dall'utente), si sceglie il file,
 * lo si copia a pezzi mostrando l'avanzamento, si contano le pagine e solo allora nasce la scheda.
 * Se qualcosa va storto dopo la copia, il file copiato viene cancellato: niente file orfani né schede a metà (spec §7.3).
 */
async function importPdf(): Promise<void> {
  if (importing.value) return
  importing.value = true
  const id = crypto.randomUUID()
  const fileName = `${id}.pdf`
  // Vero appena la copia comincia: da lì in poi un errore può aver lasciato sul telefono un file, anche solo a metà.
  let started = false
  try {
    const file = await pickPdf()
    if (!file) return
    progress.value = 0
    started = true
    await copyToPrivate(file, fileName, (done, total) => {
      progress.value = total === 0 ? 1 : done / total
    })
    const pdf = await openPdf(await documentSource(fileName))
    const pageCount = pdf.pageCount
    pdf.close()
    await repo.addDocument({ id, name: file.name.replace(/\.pdf$/i, ''), fileName, size: file.size, pageCount, categoryId: filter.value })
    // L'elenco dei file si legge una volta sola: senza questa riga il PDF appena importato comparirebbe
    // subito come «File mancante», e non si aprirebbe finché non si riapre la schermata.
    if (files.value) files.value = new Set(files.value).add(fileName)
    snackbar.show('PDF importato.')
  } catch (err) {
    console.error(err)
    if (started) {
      await deleteDocuments([fileName])
      if (files.value?.has(fileName)) {
        const rimasti = new Set(files.value)
        rimasti.delete(fileName)
        files.value = rimasti
      }
    }
    snackbar.show(err instanceof PdfPasswordError ? 'Questo PDF è protetto da password.' : 'Importazione non riuscita.')
  } finally {
    importing.value = false
    progress.value = null
  }
}

/** Un tocco apre il lettore; una riga senza il suo file non si apre e lo dice. */
function openDoc(row: { id: string; missing: boolean }): void {
  // Il clic che segue una pressione lunga non deve aprire anche il lettore.
  if (press.swallowClick()) return
  if (row.missing) {
    snackbar.show("Il file non c'è più. Reimporta il PDF.")
    return
  }
  reader.open(row.id)
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Leggere">
    <TopBar title="Leggere" nav="back" @nav="layers.close()" />
    <div ref="content" class="content" @scroll="onScroll">
      <div class="chips filter" role="group" aria-label="Filtra per categoria">
        <button class="chip" :aria-pressed="filter === null" @click="filter = null"><span class="ms chk" aria-hidden="true">check</span>Tutti</button>
        <button v-for="c in filterChips" :key="c.id" class="chip" :aria-pressed="c.pressed" @click="filter = c.id">
          <span class="ms chk" aria-hidden="true">check</span><CategoryMark :shape="c.shape" :color-index="c.colorIndex" />{{ c.name }}
        </button>
      </div>
      <div v-if="progress !== null" class="prog">
        Importazione in corso… <span>{{ Math.round(progress * 100) }}%</span>
        <div class="prog-bar"><i :style="{ width: `${Math.round(progress * 100)}%` }"></i></div>
      </div>
      <div ref="pane" class="pane">
        <ul v-if="rows && rows.length > 0" class="list">
          <li v-for="row in rows" :key="row.id" class="row" :data-id="row.id">
            <button
              class="row-main"
              aria-description="Tieni premuto per rinominare, cambiare categoria o eliminare"
              @click="openDoc(row)"
              @pointerdown="press.onPointerdown($event, row.id)"
              @pointermove="press.onPointermove"
              @pointerup="press.onPointerup"
              @pointercancel="press.onPointercancel"
              @contextmenu="press.onContextmenu($event, row.id)"
              @keydown="press.onKeydown($event, row.id)"
            >
              <span class="headline"><span>{{ row.name }}</span></span>
              <span class="supporting">
                <template v-if="row.category">
                  <span class="meta"><CategoryMark :shape="row.category.shape" :color-index="row.category.colorIndex" />{{ row.category.name }}</span>
                  <span aria-hidden="true">·</span>
                </template>
                <span v-if="row.missing" class="meta missing"><span class="ms" aria-hidden="true">error</span>File mancante</span>
                <template v-else>
                  <span class="meta">{{ row.pages }}</span>
                  <span aria-hidden="true">·</span>
                  <span class="meta">{{ row.date }}</span>
                </template>
              </span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows && filter !== null" icon="filter_list" title="Nessun PDF in questa categoria" />
        <EmptyState v-else-if="rows" icon="menu_book" title="Nessun PDF" text="Importa una dispensa o delle slide: restano solo sul telefono." />
      </div>
    </div>
    <Fab label="Importa un PDF" @click="importPdf" />
  </section>
</template>

<style scoped>
/* La fila del filtro scorre di lato quando i chip non ci stanno */
.filter{flex-wrap:nowrap;overflow-x:auto;margin:0;padding:8px 16px;scrollbar-width:none}
.filter::-webkit-scrollbar{display:none}
.filter .chip{flex:none}
/* Niente menù di Android "copia/seleziona" sulla pressione lunga: la pressione lunga apre il pannello del PDF. */
.row-main{-webkit-touch-callout:none;user-select:none}
/* Un file sparito: il motivo si legge nella riga, nel colore degli errori (come nel mockup) */
.missing{color:var(--error)}
/* «Importazione in corso…»: una copia pesante ci mette qualche secondo e l'utente deve vederlo (spec §7.3) */
.prog{margin:0 16px 8px;padding:12px 16px;border-radius:12px;background:var(--surface-c)}
.prog-bar{height:4px;margin-top:8px;border-radius:2px;background:var(--surface-c-highest);overflow:hidden}
.prog-bar i{display:block;height:100%;width:0;background:var(--primary);transition:width .2s linear}
</style>
