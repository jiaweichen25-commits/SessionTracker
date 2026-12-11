<!--
  Schermata Impostazioni: categorie (nome, colore, eliminazione), Cestino, importazione di un backup, pulizia automatica dell'Archivio e versione dell'app.
  Si apre dal menù laterale, voce "Impostazioni"; da qui si apre anche il Cestino.
-->
<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef } from 'vue'
import { fullDate } from '../../core/dates'
import { BackupError, parseBackup } from '../../core/export/backup'
import type { Category } from '../../core/model'
import type { ArchiveAutoClean } from '../../db/repo'
import { bootstrap } from '../bootstrap'
import TopBar from '../components/TopBar.vue'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useCategorySheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useLiveQuery } from '../useLiveQuery'

/** Categorie, Cestino, importazione di un backup, pulizia automatica dell'Archivio e versione dell'app. */
// Le scelte della pulizia automatica: [valore salvato nelle impostazioni, etichetta mostrata].
const CLEAN_OPTIONS: ReadonlyArray<[ArchiveAutoClean, string]> = [
  ['off', 'Mai'], ['1m', 'Dopo 1 mese'], ['3m', 'Dopo 3 mesi'], ['1y', 'Dopo 1 anno'],
]
// La versione dell'app, presa da package.json al momento della build (vedi vite.config.ts).
const VERSION = __APP_VERSION__

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const confirm = useConfirm()
// Un tocco su una categoria apre il suo pannello (nome, colore, Elimina).
const categorySheet = useCategorySheet()
// Id unici per i pulsanti radio: il nome comune del gruppo e l'id del titolo che lo descrive (aria-labelledby).
const cleanName = useId()
const cleanLabelId = useId()

// Le categorie, lette dal database: come le altre useLiveQuery, si aggiornano da sole quando i dati cambiano.
const categories = useLiveQuery(() => repo.categories('task'), [] as Category[])
// Quanti elementi ci sono nel Cestino, per la scritta sotto "Apri il Cestino".
// null finché il database non risponde: intanto la scritta resta vuota, invece di un "Vuoto" provvisorio.
const trashCount = useLiveQuery(async () => (await repo.trash()).length, null as number | null)
// La scelta salvata per la pulizia automatica; 'off' (Mai) se non è mai stata fatta.
const autoClean = useLiveQuery(() => repo.getSetting<ArchiveAutoClean>('archiveAutoClean', 'off'), 'off' as ArchiveAutoClean)
// Vero quando la pagina è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)

// Per ogni categoria: id, nome e colore del pallino.
const categoryRows = computed(() => categories.value.map(c => ({ id: c.id, name: c.name, dotStyle: { '--c': `var(--cat-${c.colorIndex})` } })))
const trashLabel = computed(() => {
  const n = trashCount.value
  return n === null ? '' : n === 0 ? 'Vuoto' : n === 1 ? '1 elemento' : `${n} elementi`
})
// Il campo file è nascosto: la riga è un pulsante (raggiungibile anche da tastiera) che lo apre.
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
// Ogni scelta sa se è quella salvata; nel template un tocco la salva subito con repo.setSetting.
const cleanOptions = computed(() => CLEAN_OPTIONS.map(([value, label]) => ({ value, label, checked: autoClean.value === value })))

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/** Legge il file scelto; uno non valido viene rifiutato con il motivo, uno valido sostituisce tutto dopo una conferma. */
async function importFile(e: Event): Promise<void> {
  // L'evento arriva dal campo file nascosto nella riga "Scegli un file JSON".
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // Svuota il campo, così si può scegliere di nuovo lo stesso file.
  input.value = ''
  if (!file) return
  let data
  try {
    data = parseBackup(await file.text())
  } catch (err) {
    snackbar.show(err instanceof BackupError ? err.message : 'Il file è danneggiato.')
    return
  }
  // " del 9 dicembre 2026", se il backup porta la sua data.
  const when = typeof data.exportedAt === 'number' ? ` del ${fullDate(data.exportedAt)}` : ''
  if (!(await confirm.ask(`Sostituire tutti i dati con quelli del backup${when}?`, 'Sostituisci'))) return
  try {
    // L'import è una sola transazione: se la scrittura fallisce (per esempio record doppi), non cambia niente.
    await repo.importData(data)
  } catch (err) {
    console.error(err)
    snackbar.show('Import non riuscito: i dati non sono cambiati.')
    return
  }
  // I dati del backup possono essere vecchi: si rifanno i passi dell'avvio (categorie, Cestino scaduto, riporto, pulizia dell'Archivio).
  await bootstrap(repo)
  snackbar.show('Backup importato')
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Impostazioni">
    <TopBar title="Impostazioni" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="onScroll">
      <div class="pane">
        <h2 class="subhead">Categorie</h2>
        <button v-for="c in categoryRows" :key="c.id" class="set-row cat-row" @click="categorySheet.open(c.id)">
          <i class="dot" :style="c.dotStyle"></i><span class="set-text">{{ c.name }}</span>
        </button>

        <h2 class="subhead">Cestino</h2>
        <button class="set-row" @click="layers.open('trash')">
          <span class="ms" aria-hidden="true">delete</span>
          <span class="set-text">Apri il Cestino<small>{{ trashLabel }}</small></span>
        </button>

        <h2 class="subhead">Importa backup</h2>
        <button class="set-row" @click="fileInput?.click()">
          <span class="ms" aria-hidden="true">upload_file</span>
          <span class="set-text">Scegli un file JSON<small>Sostituisce tutti i dati di questo telefono</small></span>
        </button>
        <input ref="fileInput" type="file" accept="application/json" hidden @change="importFile" />

        <h2 :id="cleanLabelId" class="subhead">Pulizia automatica dell'Archivio</h2>
        <p class="set-note">Le giornate archiviate più vecchie del periodo scelto vanno nel Cestino.</p>
        <div role="radiogroup" :aria-labelledby="cleanLabelId">
          <label v-for="o in cleanOptions" :key="o.value" class="radio">
            <input type="radio" :name="cleanName" :value="o.value" :checked="o.checked" @change="repo.setSetting('archiveAutoClean', o.value)" />{{ o.label }}
          </label>
        </div>

        <h2 class="subhead">Informazioni</h2>
        <div class="set-row set-info">
          <span class="ms" aria-hidden="true">info</span>
          <span class="set-text">SessionTracker<small>Versione {{ VERSION }} · i dati restano su questo telefono</small></span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Pallino del colore accanto al nome della categoria */
.cat-row .dot{width:12px;height:12px;margin:0 6px}
/* La riga Informazioni non si tocca: niente cursore a mano né velo al tocco */
.set-info{cursor:default}
.set-info::before{display:none}
/* Pulsanti radio della pulizia automatica, disegnati a mano nello stile Material 3 */
.radio{display:flex;align-items:center;gap:16px;min-height:48px;padding:0 16px;font:400 16px/24px Roboto;color:var(--on-surface);cursor:pointer}
.radio input{appearance:none;-webkit-appearance:none;flex:none;width:20px;height:20px;margin:0 2px;border:2px solid var(--on-surface-variant);border-radius:50%;display:grid;place-items:center;cursor:pointer;transition:border-color .15s}
.radio input::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--primary);transform:scale(0);transition:transform .15s var(--ease-std)}
.radio input:checked{border-color:var(--primary)}
.radio input:checked::before{transform:scale(1)}
.radio input:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
</style>
