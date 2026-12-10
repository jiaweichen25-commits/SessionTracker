<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { archiveTitle, type DateKey, doneCount } from '../../core/dates'
import ArchiveDay from '../components/ArchiveDay.vue'
import EmptyState from '../components/EmptyState.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'

/** The days older than the three tabs, newest first; a tap opens one read-only, as a layer that Back closes. */
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const days = useLiveQuery(() => repo.archiveSummary(), null as Array<{ date: DateKey; done: number; open: number }> | null)
const rows = computed(() => days.value?.map(d => ({ date: d.date, title: archiveTitle(d.date, today), count: doneCount(d.done, d.open) })) ?? null)
/** The day shown read-only; it stays set while its view slides away. */
const openDate = shallowRef<DateKey | null>(null)
const dayOpen = computed(() => layers.isOpen('archiveDay') && openDate.value !== null)
const scrolled = shallowRef(false)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

function show(date: DateKey): void {
  openDate.value = date
  layers.open('archiveDay')
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Archivio">
    <TopBar title="Archivio" nav="back" :inert="dayOpen" @nav="layers.close()" />
    <div class="content" :inert="dayOpen" @scroll="onScroll">
      <div class="pane">
        <ul v-if="rows && rows.length > 0" class="list archive-list">
          <li v-for="row in rows" :key="row.date" class="row archive-row">
            <button class="row-main" @click="show(row.date)">
              <span class="headline"><span>{{ row.title }}</span></span>
              <span class="supporting"><span class="meta">{{ row.count }}</span></span>
            </button>
          </li>
        </ul>
        <EmptyState v-else-if="rows" icon="inventory_2" title="Archivio vuoto" text="Qui finiscono le giornate più vecchie di quelle nelle tab." />
      </div>
    </div>
    <Transition name="screen">
      <ArchiveDay v-if="dayOpen && openDate" :key="openDate" :date="openDate" :today="today" />
    </Transition>
  </section>
</template>
