<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { backupLabel, type DateKey, fromKey } from '../../core/dates'
import { toJson } from '../../core/export/backup'
import { toCsv } from '../../core/export/csv'
import { saveAndShare } from '../../platform/files'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { useLiveQuery } from '../useLiveQuery'

/** PDF to read, CSV for spreadsheets, JSON for the full backup; the file goes to the share sheet. */
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const lastBackupAt = useLiveQuery(() => repo.getSetting<number | null>('lastBackupAt', null), null)
const backup = computed(() => backupLabel(lastBackupAt.value, fromKey(today)))
/** One export at a time: building a PDF takes a moment. */
const busy = shallowRef(false)

async function run(kind: 'pdf' | 'csv' | 'json'): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    const data = await repo.exportData()
    const name = `sessiontracker-${today}.${kind}`
    if (kind === 'pdf') {
      const { buildPdf } = await import('../../core/export/pdf') // jsPDF loads only when a PDF is asked for
      await saveAndShare(name, 'application/pdf', await buildPdf(data, today))
    } else if (kind === 'csv') {
      await saveAndShare(name, 'text/csv', toCsv(data, today))
    } else {
      await saveAndShare(name, 'application/json', toJson(data))
      await repo.markBackup() // only once the file has really been handed over
    }
  } catch (err) {
    // closing the share sheet without choosing is not an error worth a message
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
