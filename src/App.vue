<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { backupLabel, fromKey, isSoon } from './core/dates'
import { onBack } from './platform/backButton'
import NavDrawer from './ui/components/NavDrawer.vue'
import Snackbar from './ui/components/Snackbar.vue'
import TaskSheet from './ui/components/TaskSheet.vue'
import { type Destination, isDestination, isScreen, type ScreenLayer, useLayers } from './ui/layers'
import { useRepo } from './ui/repo'
import DayScreen from './ui/screens/DayScreen.vue'
import LaterScreen from './ui/screens/LaterScreen.vue'
import { useSnackbar } from './ui/snackbar'
import { useTaskSheet } from './ui/taskSheet'
import { useDayClock } from './ui/useDayClock'
import { useLiveQuery } from './ui/useLiveQuery'

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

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
    </div>
    <Snackbar />
    <div class="scrim" :class="{ show: scrimShown }" @click="layers.close()"></div>
    <NavDrawer :open="layers.isOpen('drawer')" :current="current" :soon="soon" :backup="backup" @go="go" />
    <TaskSheet
      v-if="sheet.request.value"
      :key="sheet.request.value.id"
      :mode="sheet.request.value.mode"
      :dest="sheet.request.value.dest"
      :date="sheet.request.value.date"
      :task-id="sheet.request.value.taskId"
      :today="today"
      :open="layers.isOpen('sheet')"
      @close="closeSheet"
    />
  </div>
</template>
