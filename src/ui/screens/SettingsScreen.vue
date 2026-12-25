<!--
  Schermata Impostazioni: avvisi (orario, «Non disturbare», notifiche spente), colore dell'icona dell'app, Cestino, importazione di un backup,
  pulizia automatica dell'Archivio e versione dell'app.
  Le categorie non stanno qui: si creano, modificano ed eliminano dai chip dei pannelli della task e della nota.
  Si apre dal menù laterale, voce "Impostazioni"; da qui si apre anche il Cestino.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useId, useTemplateRef } from 'vue'
import { fullDate } from '../../core/dates'
import { type BackupData, BackupError, parseBackup } from '../../core/export/backup'
import type { ArchiveAutoClean } from '../../db/repo'
import { onAppVisible } from '../../platform/appLifecycle'
import { dndAllowed, notificationsAllowed, openDndSettings, openNotificationSettings } from '../../platform/reminders'
import { bootstrap } from '../bootstrap'
import IconColorPicker from '../components/IconColorPicker.vue'
import TopBar from '../components/TopBar.vue'
import { useConfirm } from '../confirm'
import { useLayers } from '../layers'
import { DEFAULT_REMINDER_TIME } from '../reminderSync'
import { deleteDocuments } from '../../platform/documentFiles'
import { usePlayer } from '../player'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { useLiveQuery } from '../useLiveQuery'

/** Avvisi, Cestino, importazione di un backup, pulizia automatica dell'Archivio e versione dell'app. */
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
const player = usePlayer()
// Id unici per i pulsanti radio: il nome comune del gruppo e l'id del titolo che lo descrive (aria-labelledby).
const cleanName = useId()
const cleanLabelId = useId()

// Quanti elementi ci sono nel Cestino, per la scritta sotto "Apri il Cestino".
// null finché il database non risponde: intanto la scritta resta vuota, invece di un "Vuoto" provvisorio.
const trashCount = useLiveQuery(async () => (await repo.trash()).length, null as number | null)
// La scelta salvata per la pulizia automatica; 'off' (Mai) se non è mai stata fatta.
const autoClean = useLiveQuery(() => repo.getSetting<ArchiveAutoClean>('archiveAutoClean', 'off'), 'off' as ArchiveAutoClean)
// Vero quando la pagina è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)

// L'orario degli avvisi ('HH:MM'); cambiandolo, gli avvisi si ricalcolano da soli (ui/reminderSync.ts).
const reminderTime = useLiveQuery(() => repo.getSetting<string>('reminderTime', DEFAULT_REMINDER_TIME), DEFAULT_REMINDER_TIME)
const timeInput = useTemplateRef<HTMLInputElement>('timeInput')
/** Lo stato di «Non disturbare» e delle notifiche, dalle Impostazioni di Android; null finché non si sa. */
const dnd = shallowRef<boolean | null>(null)
const notificationsOn = shallowRef<boolean | null>(null)
const dndLabel = computed(() => (dnd.value === null ? '' : dnd.value ? 'Consentiti' : 'Non consentiti'))

/** Rilegge i due stati: all'apertura e a ogni ritorno nell'app, perché l'utente può averli cambiati nelle Impostazioni di Android. */
async function readPermissions(): Promise<void> {
  const [d, n] = await Promise.all([dndAllowed(), notificationsAllowed()])
  dnd.value = d
  notificationsOn.value = n
}
onMounted(() => void readPermissions())
const offVisible = onAppVisible(() => void readPermissions())
onUnmounted(offVisible)

/** Salva l'orario scelto; un campo svuotato non cambia niente. */
function saveTime(e: Event): void {
  const value = (e.target as HTMLInputElement).value
  if (/^\d{2}:\d{2}$/.test(value)) void repo.setSetting('reminderTime', value)
}

/** Un tocco sulla riga apre il selettore dell'ora del telefono, dove il browser lo sa fare; altrimenti porta il fuoco al campo. */
function pickTime(e: MouseEvent): void {
  const input = timeInput.value
  if (!input || e.target === input) return
  e.preventDefault()
  try {
    input.showPicker()
  } catch {
    input.focus()
  }
}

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
  // L'import sostituisce tutto: i PDF e le immagini che il backup non conosce spariscono con il loro file, senza passare dal Cestino.
  const persi = (await repo.filesLostBy(data)).length
  const avviso = persi === 0 ? '' : persi === 1 ? ' 1 file importato dopo verrà eliminato.' : ` ${persi} file importati dopo verranno eliminati.`
  if (!(await confirm.ask(`Sostituire tutti i dati con quelli del backup${when}?${avviso}`, 'Sostituisci'))) return
  // Da qui alla fine l'audio in ascolto sta fermo, e il lettore non scrive nelle schede: vale il punto del backup.
  const resumePlayer = await player.suspend(repo)
  try {
    await replaceData(data)
  } finally {
    resumePlayer()
  }
}

/** Mette i dati del backup al posto di quelli che ci sono, e cancella i file rimasti senza scheda. */
async function replaceData(data: BackupData): Promise<void> {
  let orfani: string[]
  try {
    // L'import è una sola transazione: se la scrittura fallisce (per esempio record doppi), non cambia niente.
    // Restituisce i file dei documenti che nessuna scheda nomina più: si cancellano DOPO aver scritto, mai prima,
    // altrimenti un backup rifatto sullo stesso telefono si porterebbe via tutti i PDF e le immagini (spec §8).
    orfani = await repo.importData(data)
  } catch (err) {
    console.error(err)
    snackbar.show('Import non riuscito: i dati non sono cambiati.')
    return
  }
  await deleteDocuments(orfani)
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
        <h2 class="subhead">Avvisi</h2>
        <label class="set-row" @click="pickTime">
          <span class="ms" aria-hidden="true">schedule</span>
          <span class="set-text">Orario degli avvisi<small>Il giorno prima della scadenza delle task importanti</small></span>
          <input ref="timeInput" class="time" type="time" aria-label="Orario degli avvisi" :value="reminderTime" required @change="saveTime" />
        </label>
        <button class="set-row" @click="openDndSettings()">
          <span class="ms" aria-hidden="true">do_not_disturb_on</span>
          <span class="set-text">Avvisi con Non disturbare<small>{{ dndLabel }}</small></span>
        </button>
        <button v-if="notificationsOn === false" class="set-row" @click="openNotificationSettings()">
          <span class="ms" aria-hidden="true">notifications_off</span>
          <span class="set-text">Notifiche spente<small>Attivale per ricevere gli avvisi</small></span>
        </button>

        <IconColorPicker />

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
/* L'orario degli avvisi, a destra della riga: il valore attuale, toccabile */
.time{margin-left:auto;padding:4px 8px;border:0;border-radius:8px;background:var(--surface-c-highest);font:500 16px/24px Roboto;color:var(--on-surface)}
.time:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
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
