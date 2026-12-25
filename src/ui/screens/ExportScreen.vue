<!--
  Schermata Esporta: salva tutti i dati in PDF (da leggere), CSV (per Excel e Fogli Google) o JSON (il backup completo).
  Si apre dal menù laterale, voce "Esporta".
  Il file passa al menù Condividi di Android; sul web si scarica.
-->
<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { backupLabel, type DateKey, fromKey } from '../../core/dates'
import { hasReserved, toJson } from '../../core/export/backup'
import { toCsv } from '../../core/export/csv'
import { unlock } from '../../platform/deviceLock'
import { saveAndShare } from '../../platform/files'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { usePlayer } from '../player'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { useLiveQuery } from '../useLiveQuery'

/** PDF da leggere, CSV per i fogli di calcolo, JSON per il backup completo; il file va al menù Condividi. */
// Prop: `today`, la data di oggi; entra nel nome dei file (sessiontracker-2026-12-09.pdf) e nella scritta "Ultimo backup".
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const player = usePlayer()
// Quando è stato fatto l'ultimo backup JSON (in ms), o null se mai; si aggiorna da solo dopo markBackup().
// undefined finché il database non risponde: intanto la scritta resta vuota, senza un testo provvisorio.
const lastBackupAt = useLiveQuery(() => repo.getSetting<number | null>('lastBackupAt', null), undefined as number | null | undefined)
// La scritta sotto "Backup completo" ("Ultimo backup: oggi") e se va evidenziata (stale: oltre 14 giorni, o nessun backup).
const backup = computed(() => (lastBackupAt.value === undefined ? { text: '', stale: false } : backupLabel(lastBackupAt.value, fromKey(today))))
/** Un'esportazione alla volta: creare un PDF richiede qualche istante. */
const busy = shallowRef(false)

/** Legge tutti i dati, crea il file nel formato scelto e lo passa a saveAndShare; se qualcosa va storto, lo dice una snackbar. Un backup con note o file riservati chiede prima impronta o PIN. */
async function run(kind: 'pdf' | 'csv' | 'json'): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    // Il punto dell'audio in ascolto è ancora nel lettore: prima si riporta nella scheda.
    if (kind === 'json') await player.collect(repo).catch(err => console.error(err))
    const data = await repo.exportData()
    const name = `sessiontracker-${today}.${kind}`
    if (kind === 'pdf') {
      const { buildPdf } = await import('../../core/export/pdf') // jsPDF si carica solo quando si chiede un PDF
      await saveAndShare(name, 'application/pdf', await buildPdf(data, today))
    } else if (kind === 'csv') {
      await saveAndShare(name, 'text/csv', toCsv(data, today))
    } else {
      // Il backup contiene in chiaro le note riservate e le anteprime delle immagini: senza impronta o PIN chiunque abbia il telefono le leggerebbe da lì.
      if (hasReserved(data) && !(await unlock('Crea il backup con i contenuti riservati'))) return
      await saveAndShare(name, 'application/json', toJson(data))
      await repo.markBackup() // solo dopo che il file è stato davvero consegnato
    }
  } catch (err) {
    // chiudere il menù Condividi senza scegliere non è un errore da segnalare
    if (!/cancel/i.test(String((err as Error)?.message ?? err))) snackbar.show('Esportazione non riuscita.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="screen" aria-label="Esporta">
    <TopBar title="Esporta" nav="back" @nav="layers.close()" />
    <div class="content">
      <div class="pane">
        <button class="set-row" :disabled="busy" @click="run('pdf')">
          <span class="ms" aria-hidden="true">picture_as_pdf</span>
          <span class="set-text">PDF<small>Da leggere: giornate, Più avanti e note</small></span>
        </button>
        <button class="set-row" :disabled="busy" @click="run('csv')">
          <span class="ms" aria-hidden="true">table_view</span>
          <span class="set-text">CSV (Excel, Fogli Google)<small>Una riga per task, per i fogli di calcolo</small></span>
        </button>
        <button class="set-row" :disabled="busy" @click="run('json')">
          <span class="ms" aria-hidden="true">backup</span>
          <span class="set-text">Backup completo (JSON)<small :class="{ stale: backup.stale }">{{ backup.text }}</small></span>
        </button>
        <p class="set-note">Il backup JSON è l'unica copia dei tuoi dati fuori dal telefono: tienilo in un posto sicuro.</p>
      </div>
    </div>
  </section>
</template>
