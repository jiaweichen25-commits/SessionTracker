<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { backupLabel, fromKey, isSoon } from './core/dates'
import { onBack } from './platform/backButton'
import NavDrawer from './ui/components/NavDrawer.vue'
import Snackbar from './ui/components/Snackbar.vue'
import { type Destination, isDestination, useLayers } from './ui/layers'
import { useRepo } from './ui/repo'
import DayScreen from './ui/screens/DayScreen.vue'
import { useSnackbar } from './ui/snackbar'
import { useDayClock } from './ui/useDayClock'
import { useLiveQuery } from './ui/useLiveQuery'

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()

const today = useDayClock()
const laterDues = useLiveQuery(async () => (await repo.laterTasks()).map(t => t.due), [] as Array<string | null>)
const lastBackupAt = useLiveQuery(() => repo.getSetting<number | null>('lastBackupAt', null), null)
const soon = computed(() => laterDues.value.some(due => isSoon(due, today.value)))
const backup = computed(() => backupLabel(lastBackupAt.value, fromKey(today.value)))

/** The screen the menu shows as current: the topmost one opened from it, or the day. */
const current = computed<Destination>(() => [...layers.stack.value].reverse().find(isDestination) ?? 'day')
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
      <DayScreen :key="today" :today="today" :badge="soon" />
    </div>
    <Snackbar />
    <div class="scrim" :class="{ show: scrimShown }" @click="layers.close()"></div>
    <NavDrawer :open="layers.isOpen('drawer')" :current="current" :soon="soon" :backup="backup" @go="go" />
  </div>
</template>
