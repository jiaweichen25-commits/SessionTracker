<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { backupLabel, fromKey, isSoon } from './core/dates'
import { onBack } from './platform/backButton'
import CategorySheet from './ui/components/CategorySheet.vue'
import ConfirmDialog from './ui/components/ConfirmDialog.vue'
import NavDrawer from './ui/components/NavDrawer.vue'
import NoteSheet from './ui/components/NoteSheet.vue'
import Snackbar from './ui/components/Snackbar.vue'
import TaskSheet from './ui/components/TaskSheet.vue'
import { type Destination, isDestination, isScreen, type ScreenLayer, useLayers } from './ui/layers'
import { useRepo } from './ui/repo'
import ArchiveScreen from './ui/screens/ArchiveScreen.vue'
import DayScreen from './ui/screens/DayScreen.vue'
import ExportScreen from './ui/screens/ExportScreen.vue'
import LaterScreen from './ui/screens/LaterScreen.vue'
import NotesScreen from './ui/screens/NotesScreen.vue'
import SettingsScreen from './ui/screens/SettingsScreen.vue'
import TrashScreen from './ui/screens/TrashScreen.vue'
import { useConfirm } from './ui/confirm'
import { useSnackbar } from './ui/snackbar'
import { useTaskSheet } from './ui/sheets'
import { useDayClock } from './ui/useDayClock'
import { useLiveQuery } from './ui/useLiveQuery'

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheetRequest = useTaskSheet().request
const confirm = useConfirm()
const question = computed(() => confirm.question.value)

const today = useDayClock()
const laterDues = useLiveQuery(async () => (await repo.laterTasks()).map(t => t.due), [] as Array<string | null>)
const lastBackupAt = useLiveQuery(() => repo.getSetting<number | null>('lastBackupAt', null), null)
const soon = computed(() => laterDues.value.some(due => isSoon(due, today.value)))
const backup = computed(() => backupLabel(lastBackupAt.value, fromKey(today.value)))

/** The screen the menu shows as current: the topmost one opened from it, or the day. */
const current = computed<Destination>(() => [...layers.stack.value].reverse().find(isDestination) ?? 'day')
/** The full screen on top: only that one takes input. */
const topScreen = computed<ScreenLayer | 'day'>(() => [...layers.stack.value].reverse().find(isScreen) ?? 'day')
const scrimShown = computed(() => layers.isOpen('drawer') || layers.isOpen('sheet'))
const overlayOpen = computed(() => scrimShown.value || layers.isOpen('dialog'))

/** Menu destinations replace each other: the menu closes and the new screen opens above the day. */
function go(dest: Destination): void {
  if (dest === current.value) {
    layers.close()
    return
  }
  layers.closeAll()
  if (dest !== 'day') layers.open(dest)
}

const taskRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'task' ? r : null
})
const noteRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'note' ? r : null
})
const categoryRequest = computed(() => {
  const r = sheetRequest.value
  return r?.kind === 'category' ? r : null
})

function closeSheet(): void {
  if (layers.stack.value.at(-1) === 'sheet') layers.close()
}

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
  <div class="app" :class="{ 'has-snack': snackbar.state.visible }">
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
        <ExportScreen v-if="layers.isOpen('export')" :today="today" :inert="topScreen !== 'export'" />
      </Transition>
      <Transition name="screen">
        <SettingsScreen v-if="layers.isOpen('settings')" :inert="topScreen !== 'settings'" />
      </Transition>
      <Transition name="screen">
        <TrashScreen v-if="layers.isOpen('trash')" :today="today" :inert="topScreen !== 'trash'" />
      </Transition>
    </div>
    <Snackbar />
    <div class="scrim" :class="{ show: scrimShown }" @click="layers.close()"></div>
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
    <NoteSheet v-if="noteRequest" :key="noteRequest.id" :note-id="noteRequest.noteId" :open="layers.isOpen('sheet')" @close="closeSheet" />
    <CategorySheet
      v-if="categoryRequest"
      :key="categoryRequest.id"
      :category-id="categoryRequest.categoryId"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
    />
    <ConfirmDialog
      v-if="question"
      :key="question.id"
      :text="question.text"
      :confirm-label="question.confirmLabel"
      :open="layers.isOpen('dialog')"
      @answer="confirm.answer"
    />
  </div>
</template>
