<script setup lang="ts">
import { ref } from 'vue'
import { archiveTitle, type DateKey, doneCount } from '../../core/dates'
import ArchiveDay from '../components/ArchiveDay.vue'
import EmptyState from '../components/EmptyState.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'

/** The days older than the three tabs, newest first; a tap opens one read-only, as a layer that Back closes. */
defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const days = useLiveQuery(() => repo.archiveSummary(), null as Array<{ date: DateKey; done: number; open: number }> | null)
const openDate = ref<DateKey | null>(null)
const scrolled = ref(false)

function show(date: DateKey): void {
  openDate.value = date
  layers.open('archiveDay')
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Archivio">
    <TopBar title="Archivio" nav="back" :inert="layers.isOpen('archiveDay')" @nav="layers.close()" />
    <div class="content" :inert="layers.isOpen('archiveDay')" @scroll="scrolled = ($event.target as HTMLElement).scrollTop > 0">
      <div class="pane">
        <ul v-if="days && days.length > 0" class="list archive-list">
          <li v-for="day in days" :key="day.date" class="row archive-row">
            <button class="row-main" @click="show(day.date)">
              <span class="headline"><span>{{ archiveTitle(day.date, today) }}</span></span>
              <span class="supporting"><span class="meta">{{ doneCount(day.done, day.open) }}</span></span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="days" icon="inventory_2" title="Archivio vuoto" text="Qui finiscono le giornate più vecchie di quelle nelle tab." />
      </div>
    </div>
    <Transition name="screen">
      <ArchiveDay v-if="layers.isOpen('archiveDay') && openDate" :key="openDate" :date="openDate" :today="today" />
    </Transition>
  </section>
</template>
