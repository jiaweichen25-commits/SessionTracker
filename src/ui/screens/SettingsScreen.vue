<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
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

/** Categories, the trash, importing a backup, the archive auto-clean and the app's version. */
const CLEAN_OPTIONS: ReadonlyArray<[ArchiveAutoClean, string]> = [
  ['off', 'Mai'], ['1m', 'Dopo 1 mese'], ['3m', 'Dopo 3 mesi'], ['1y', 'Dopo 1 anno'],
]
const VERSION = __APP_VERSION__

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const confirm = useConfirm()
const categorySheet = useCategorySheet()
const cleanName = useId()
const cleanLabelId = useId()

const categories = useLiveQuery(() => repo.categories(), [] as Category[])
const trashCount = useLiveQuery(async () => (await repo.trash()).length, 0)
const autoClean = useLiveQuery(() => repo.getSetting<ArchiveAutoClean>('archiveAutoClean', 'off'), 'off' as ArchiveAutoClean)
const scrolled = shallowRef(false)

const categoryRows = computed(() => categories.value.map(c => ({ id: c.id, name: c.name, dotStyle: { '--c': `var(--cat-${c.colorIndex})` } })))
const trashLabel = computed(() => (trashCount.value === 0 ? 'Vuoto' : trashCount.value === 1 ? '1 elemento' : `${trashCount.value} elementi`))
const cleanOptions = computed(() => CLEAN_OPTIONS.map(([value, label]) => ({ value, label, checked: autoClean.value === value })))

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

/** Reads the chosen file; a bad one is refused with its reason, a good one replaces everything after a confirmation. */
async function importFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  let data
  try {
    data = parseBackup(await file.text())
  } catch (err) {
    snackbar.show(err instanceof BackupError ? err.message : 'Il file è danneggiato.')
    return
  }
  const when = typeof data.exportedAt === 'number' ? ` del ${fullDate(data.exportedAt)}` : ''
  if (!(await confirm.ask(`Sostituire tutti i dati con quelli del backup${when}?`, 'Sostituisci'))) return
  await repo.importData(data)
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
        <label class="set-row">
          <span class="ms" aria-hidden="true">upload_file</span>
          <span class="set-text">Scegli un file JSON<small>Sostituisce tutti i dati di questo telefono</small></span>
          <input type="file" accept="application/json" hidden @change="importFile" />
        </label>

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
.cat-row .dot{width:12px;height:12px;margin:0 6px}
.set-info{cursor:default}
.set-info::before{display:none}
.radio{display:flex;align-items:center;gap:16px;min-height:48px;padding:0 16px;font:400 16px/24px Roboto;color:var(--on-surface);cursor:pointer}
.radio input{appearance:none;-webkit-appearance:none;flex:none;width:20px;height:20px;margin:0 2px;border:2px solid var(--on-surface-variant);border-radius:50%;display:grid;place-items:center;cursor:pointer;transition:border-color .15s}
.radio input::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--primary);transform:scale(0);transition:transform .15s var(--ease-std)}
.radio input:checked{border-color:var(--primary)}
.radio input:checked::before{transform:scale(1)}
.radio input:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
</style>
