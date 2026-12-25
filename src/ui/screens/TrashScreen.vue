<!--
  Schermata Cestino: le task, le note, i PDF, le immagini, gli audio, i video e le giornate eliminate, dalla più recente, ognuna con il giorno in cui è stata eliminata.
  Si apre dalle Impostazioni, riga "Apri il Cestino".
  Ogni elemento si può ripristinare o eliminare per sempre; dopo 30 giorni sparisce da solo.
-->
<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { type DateKey, noteDate } from '../../core/dates'
import type { DocumentKind } from '../../core/model'
import type { TrashItem } from '../../db/repo'
import { deleteDocuments } from '../../platform/documentFiles'
import AppIcon from '../components/AppIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import TopBar from '../components/TopBar.vue'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** Ciò che è stato eliminato, dal più recente: ogni elemento si può ripristinare o eliminare per sempre (dopo una conferma). */
// Prop: `today`, la data di oggi, per scrivere quando è stato eliminato ogni elemento ("eliminata mer 9 dic").
const { today } = defineProps<{ today: DateKey }>()

// Icona ed etichetta per ogni tipo di elemento (le giornate arrivano dalla pulizia automatica dell'Archivio).
interface Kind {
  icon: string
  label: string
}
const KIND: Record<Exclude<TrashItem['kind'], 'document'>, Kind> = {
  task: { icon: 'task_alt', label: 'Task' },
  note: { icon: 'sticky_note_2', label: 'Nota' },
  day: { icon: 'event', label: 'Giornata' },
}
const DOCUMENT_KIND: Record<DocumentKind, Kind> = {
  pdf: { icon: 'picture_as_pdf', label: 'PDF' },
  image: { icon: 'image', label: 'Immagine' },
  audio: { icon: 'audio', label: 'Audio' },
  video: { icon: 'theaters', label: 'Video' },
}
const kindOf = (item: TrashItem): Kind => (item.kind === 'document' ? DOCUMENT_KIND[item.documentKind ?? 'pdf'] : KIND[item.kind])

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const confirm = useConfirm()
// Gli elementi del Cestino; null finché il database non risponde (intanto niente stato vuoto).
const items = useLiveQuery(() => repo.trash(), null as TrashItem[] | null)
// Le righe da disegnare. La chiave unisce tipo e id, così resta unica tra task, note e giornate (per una giornata l'id è la data).
const rows = computed(() =>
  items.value?.map(item => ({
    item,
    key: `${item.kind}:${item.id}`,
    icon: kindOf(item).icon,
    kind: kindOf(item).label,
    deleted: `eliminata ${noteDate(item.deletedAt, today)}`,
  })) ?? null,
)
// Vero quando l'elenco è scorso in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
// Animazione delle righe (useFlip): quando l'elenco cambia, le righe ([data-id]) scivolano al nuovo posto e quelle nuove compaiono con un lampo.
useFlip(pane, rows)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

// "Ripristina": l'elemento torna dov'era, con la snackbar "Ripristinata".
async function restore(item: TrashItem): Promise<void> {
  await repo.restore(item)
  snackbar.show('Ripristinata')
}

// L'icona a destra: elimina per sempre, solo se l'utente conferma nella finestra di dialogo.
// Per un documento il repository restituisce il nome del suo file: il file vero si cancella qui, perché src/db/ non tocca il filesystem.
async function deleteForever(item: TrashItem): Promise<void> {
  if (!(await confirm.ask('Eliminare per sempre? Non si può annullare.', 'Elimina'))) return
  const fileNames = await repo.deleteForever(item)
  if (fileNames.length > 0) await deleteDocuments(fileNames)
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Cestino">
    <TopBar title="Cestino" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="onScroll">
      <div ref="pane" class="pane">
        <template v-if="rows && rows.length > 0">
          <p class="trash-note">Gli elementi vengono eliminati per sempre dopo 30 giorni.</p>
          <ul class="list">
            <li v-for="row in rows" :key="row.key" class="row trash-row" :data-id="row.key">
              <div class="row-main">
                <span class="headline"><span>{{ row.item.label }}</span></span>
                <span class="supporting">
                  <span class="meta"><AppIcon :name="row.icon" />{{ row.kind }}</span>
                  <span aria-hidden="true">·</span>
                  <span class="meta">{{ row.deleted }}</span>
                </span>
              </div>
              <button class="btn tonal" @click="restore(row.item)">Ripristina</button>
              <button class="icon-btn" :aria-label="`Elimina per sempre: ${row.item.label}`" @click="deleteForever(row.item)">
                <span class="ms" aria-hidden="true">delete_forever</span>
              </button>
            </li>
          </ul>
        </template>
        <EmptyState v-else-if="rows" icon="delete" title="Cestino vuoto" text="Quello che elimini resta qui per 30 giorni, poi sparisce per sempre." />
      </div>
    </div>
  </section>
</template>

<style scoped>
.trash-note{margin:0;padding:8px 16px;font:400 14px/20px Roboto;color:var(--on-surface-variant)}
/* Qui la riga non si tocca: si usano solo i due pulsanti a destra */
.trash-row .row-main{padding-left:16px;cursor:default}
.trash-row .btn.tonal{margin-right:0}
.trash-row .icon-btn{margin-right:4px}
</style>
