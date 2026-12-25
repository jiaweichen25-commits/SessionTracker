<!--
  Il componente radice, montato da main.ts. Mostra la giornata e, sopra, le schermate aperte dal menù
  (Più avanti, Note, Archivio, Leggere, Immagini, Audio, Video, Esporta, Impostazioni, Cestino), poi la barretta dell'audio, snackbar, menù, pannelli e dialog di conferma.
  Solo il livello in cima riceve l'input (gli altri sono inert) e Indietro chiude il livello in cima.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { backupLabel, fromKey, isSoon } from './core/dates'
import { onBack } from './platform/backButton'
import CategorySheet from './ui/components/CategorySheet.vue'
import ConfirmDialog from './ui/components/ConfirmDialog.vue'
import MiniPlayer from './ui/components/MiniPlayer.vue'
import NavDrawer from './ui/components/NavDrawer.vue'
import DocumentSheet from './ui/components/DocumentSheet.vue'
import NoteSheet from './ui/components/NoteSheet.vue'
import Snackbar from './ui/components/Snackbar.vue'
import TaskSheet from './ui/components/TaskSheet.vue'
import { type Destination, isDestination, isScreen, type ScreenLayer, useLayers } from './ui/layers'
import { usePlayer, usePlayerSync } from './ui/player'
import { useReader } from './ui/reader'
import { useRepo } from './ui/repo'
import ArchiveScreen from './ui/screens/ArchiveScreen.vue'
import AudioScreen from './ui/screens/AudioScreen.vue'
import DayScreen from './ui/screens/DayScreen.vue'
import ExportScreen from './ui/screens/ExportScreen.vue'
import ImageViewerScreen from './ui/screens/ImageViewerScreen.vue'
import ImagesScreen from './ui/screens/ImagesScreen.vue'
import LaterScreen from './ui/screens/LaterScreen.vue'
import NotesScreen from './ui/screens/NotesScreen.vue'
import PdfReaderScreen from './ui/screens/PdfReaderScreen.vue'
import PlayerScreen from './ui/screens/PlayerScreen.vue'
import ReadScreen from './ui/screens/ReadScreen.vue'
import SettingsScreen from './ui/screens/SettingsScreen.vue'
import TrashScreen from './ui/screens/TrashScreen.vue'
import VideoPlayerScreen from './ui/screens/VideoPlayerScreen.vue'
import VideoScreen from './ui/screens/VideoScreen.vue'
import { useConfirm } from './ui/confirm'
import { useSnackbar } from './ui/snackbar'
import { type MediaChoice, useCategorySheet, useNewMediaSheet, useTaskSheet } from './ui/sheets'
import { useReminderSync } from './ui/reminderSync'
import { useDayClock } from './ui/useDayClock'
import { useLiveQuery } from './ui/useLiveQuery'
import { useWatching } from './ui/watching'

const repo = useRepo()
const layers = useLayers()
// Nel template: con la snackbar visibile, .app prende la classe has-snack e il FAB sale (base.css).
const snackbar = useSnackbar()
// La richiesta del pannello aperto, che sia di una task, di una nota o di una categoria (vedi ui/sheets.ts).
const sheetRequest = useTaskSheet().request
const confirm = useConfirm()
// Nel template Vue toglie il .value da solo soltanto ai ref di primo livello: per questo la domanda ha una sua copia qui.
const question = computed(() => confirm.question.value)

// Oggi, aggiornato a mezzanotte. Nel template è anche la :key di DayScreen: al cambio di giorno la giornata riparte da zero.
const today = useDayClock()
// Gli avvisi delle task importanti si ricalcolano da soli quando cambiano le task o l'orario, e al ritorno in primo piano.
useReminderSync()
// L'audio caricato: i punti raggiunti tornano nelle schede, e se suonava già si ritrova.
usePlayerSync()
// Per il menù: il pallino delle scadenze vicine in "Più avanti" e la scritta dell'ultimo backup.
const laterDues = useLiveQuery(async () => (await repo.laterTasks()).map(t => t.due), [] as Array<string | null>)
// undefined finché il database non risponde: intanto la scritta resta vuota, invece di un "Nessun backup ancora" provvisorio.
const lastBackupAt = useLiveQuery(() => repo.getSetting<number | null>('lastBackupAt', null), undefined as number | null | undefined)
const soon = computed(() => laterDues.value.some(due => isSoon(due, today.value)))
// fromKey(today) al posto di new Date(): così la scritta si aggiorna anche quando cambia il giorno.
const backup = computed(() =>
  lastBackupAt.value === undefined ? { text: '', stale: false } : backupLabel(lastBackupAt.value, fromKey(today.value)),
)

/** La schermata che il menù segna come attuale: l'ultima aperta dal menù, oppure la giornata. */
// Il PDF aperto nel lettore (schermata 'reader').
const reader = useReader()
// Il video nel suo lettore (schermata 'watch').
const watching = useWatching()
const current = computed<Destination>(() => [...layers.stack.value].reverse().find(isDestination) ?? 'day')
/** La schermata in cima: solo lei riceve l'input, le altre sono inert. */
const topScreen = computed<ScreenLayer | 'day'>(() => [...layers.stack.value].reverse().find(isScreen) ?? 'day')
// Il velo scuro sta sotto menù e pannello e un tocco chiude il livello in cima (i dialog hanno il loro velo).
// Con un livello aperto sopra, le schermate sotto diventano inert.
const scrimShown = computed(() => layers.isOpen('drawer') || layers.isOpen('sheet'))
const overlayOpen = computed(() => scrimShown.value || layers.isOpen('dialog'))
// La barretta c'è finché un audio è caricato, tranne nel suo lettore, in quello dei video e a schermo intero (PDF e immagini).
const { id: audioId } = usePlayer()
const miniShown = computed(
  () => audioId.value !== null && topScreen.value !== 'player' && topScreen.value !== 'watch' && topScreen.value !== 'viewer' && !(topScreen.value === 'reader' && reader.full.value),
)

/** Le destinazioni del menù si sostituiscono: il menù si chiude e la nuova schermata si apre sopra la giornata. Scegliere quella già aperta chiude solo il menù. */
function go(dest: Destination): void {
  if (dest === current.value) {
    layers.close()
    return
  }
  layers.closeAll()
  if (dest !== 'day') layers.open(dest)
}

// La richiesta divisa per tipo: ognuno ha il suo pannello, che resta montato mentre scivola via.
// Nel template l'id della richiesta fa da :key, così ogni nuova apertura riparte da un modulo vuoto.
const taskRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'task' ? r : null
})
const noteRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'note' ? r : null
})
const documentRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'document' ? r : null
})
const newMediaRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'newMedia' ? r : null
})
// «Nuova immagine» e «Nuovo audio» rispondono all'import che li ha aperti: con la scelta dopo Salva, con null se si chiude in un altro modo.
const newMediaSheet = useNewMediaSheet()
function onMediaDone(choice: MediaChoice, force = false): void {
  newMediaSheet.done(choice)
  closeSheet(force)
}
watch(
  () => layers.isOpen('sheet'),
  isOpen => {
    if (!isOpen) newMediaSheet.done(null)
  },
)
// Il pannello della categoria ha la sua richiesta: si apre sopra quello della task o della nota.
const categorySheet = useCategorySheet()
const categoryRequest = computed(() => categorySheet.request.value)
/** Il pannello della categoria ha finito: il chip che l'ha aperto riceve l'id della categoria creata (o null) e il pannello si chiude. */
function onCategoryDone(createdId: string | null): void {
  categorySheet.done(createdId)
  if (layers.stack.value.at(-1) === 'categorySheet') layers.close()
}
// Chiuso in un altro modo (Indietro, tocco sul velo): chi aspettava riceve null.
watch(
  () => layers.isOpen('categorySheet'),
  isOpen => {
    if (!isOpen) categorySheet.done(null)
  },
)

/**
 * Chiude il pannello solo se è ancora il livello in cima, per non chiudere per sbaglio il livello sotto.
 * Con `force` chiude anche quello che c'è sopra (pannello della categoria, conferma): lo chiede la regola del minuto di ciò che è riservato.
 */
function closeSheet(force = false): void {
  if (force) {
    layers.closeFrom('sheet')
    return
  }
  if (layers.stack.value.at(-1) === 'sheet') layers.close()
}

// Indietro chiude il livello in cima; senza livelli aperti risponde false (su Android l'app va in secondo piano).
let offBack: (() => void) | undefined
onMounted(() => {
  offBack = onBack(() => {
    if (layers.stack.value.length === 0) return false
    layers.close()
    return true
  })
})
onUnmounted(() => offBack?.())
</script>

<template>
  <div class="app" :class="{ 'has-snack': snackbar.state.visible, 'has-mini': miniShown }">
    <div class="screens" :inert="overlayOpen">
      <DayScreen :key="today" :today="today" :badge="soon" :inert="topScreen !== 'day'" />
      <Transition name="screen">
        <LaterScreen v-if="layers.isOpen('later')" :today="today" :inert="topScreen !== 'later'" />
      </Transition>
      <Transition name="screen">
        <NotesScreen v-if="layers.isOpen('notes')" :today="today" :inert="topScreen !== 'notes'" />
      </Transition>
      <Transition name="screen">
        <ArchiveScreen v-if="layers.isOpen('archive')" :today="today" :inert="topScreen !== 'archive'" />
      </Transition>
      <Transition name="screen">
        <ReadScreen v-if="layers.isOpen('read')" :today="today" :inert="topScreen !== 'read'" />
      </Transition>
      <Transition name="screen">
        <PdfReaderScreen v-if="layers.isOpen('reader') && reader.documentId.value" :key="reader.documentId.value" :document-id="reader.documentId.value" :inert="topScreen !== 'reader'" />
      </Transition>
      <Transition name="screen">
        <ImagesScreen v-if="layers.isOpen('images')" :today="today" :inert="topScreen !== 'images'" />
      </Transition>
      <Transition name="screen">
        <ImageViewerScreen v-if="layers.isOpen('viewer')" :inert="topScreen !== 'viewer'" />
      </Transition>
      <Transition name="screen">
        <AudioScreen v-if="layers.isOpen('audio')" :today="today" :inert="topScreen !== 'audio'" />
      </Transition>
      <Transition name="screen">
        <VideoScreen v-if="layers.isOpen('video')" :today="today" :inert="topScreen !== 'video'" />
      </Transition>
      <Transition name="screen">
        <VideoPlayerScreen v-if="layers.isOpen('watch') && watching.doc.value" :key="watching.doc.value.id" :doc="watching.doc.value" :inert="topScreen !== 'watch'" />
      </Transition>
      <Transition name="screen">
        <ExportScreen v-if="layers.isOpen('export')" :today="today" :inert="topScreen !== 'export'" />
      </Transition>
      <Transition name="screen">
        <SettingsScreen v-if="layers.isOpen('settings')" :inert="topScreen !== 'settings'" />
      </Transition>
      <Transition name="screen">
        <TrashScreen v-if="layers.isOpen('trash')" :today="today" :inert="topScreen !== 'trash'" />
      </Transition>
      <!-- Per ultimo: si apre sopra qualunque schermata -->
      <Transition name="screen">
        <PlayerScreen v-if="layers.isOpen('player')" :inert="topScreen !== 'player'" />
      </Transition>
    </div>
    <MiniPlayer v-if="miniShown" :inert="overlayOpen" />
    <Snackbar />
    <!-- Un tocco sul velo chiude il livello in cima, ma solo mentre il velo è mostrato: mentre sfuma non chiude niente. -->
    <div class="scrim" :class="{ show: scrimShown }" @click="scrimShown && layers.close()"></div>
    <NavDrawer :open="layers.isOpen('drawer')" :current="current" :soon="soon" :backup="backup" @go="go" />
    <TaskSheet
      v-if="taskRequest"
      :key="taskRequest.id"
      :mode="taskRequest.mode"
      :dest="taskRequest.dest"
      :date="taskRequest.date"
      :task-id="taskRequest.taskId"
      :today="today"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
    />
    <NoteSheet
      v-if="noteRequest"
      :key="noteRequest.id"
      :note-id="noteRequest.noteId"
      :category-id="noteRequest.categoryId"
      :reserved="noteRequest.reserved"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
    />
    <DocumentSheet
      v-if="documentRequest"
      :key="documentRequest.id"
      :kind="documentRequest.documentKind"
      :document-id="documentRequest.documentId"
      :draft="null"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
    />
    <DocumentSheet
      v-if="newMediaRequest"
      :key="newMediaRequest.id"
      :kind="newMediaRequest.draft.kind"
      :document-id="null"
      :draft="newMediaRequest.draft"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
      @done="onMediaDone"
    />
    <!-- Il velo tra il pannello della task o della nota e quello della categoria: un tocco chiude solo il pannello della categoria. -->
    <div class="scrim cat-scrim" :class="{ show: layers.isOpen('categorySheet') }" @click="layers.isOpen('categorySheet') && layers.close()"></div>
    <CategorySheet
      v-if="categoryRequest"
      :key="categoryRequest.id"
      :request="categoryRequest"
      :open="layers.isOpen('categorySheet')"
      @done="onCategoryDone"
    />
    <ConfirmDialog
      v-if="question"
      :key="question.id"
      :text="question.text"
      :confirm-label="question.confirmLabel"
      :cancel-label="question.cancelLabel"
      :open="layers.isOpen('dialog')"
      @answer="confirm.answer"
    />
  </div>
</template>
