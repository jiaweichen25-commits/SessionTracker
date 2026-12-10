<script setup lang="ts">
import { archiveTitle, type DateKey } from '../../core/dates'
import type { EntryView } from '../../core/model'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'
import TaskList from './TaskList.vue'
import TopBar from './TopBar.vue'

/** An archived day, read-only: the same list as the day, without active checkboxes, editing or reordering. */
const props = defineProps<{ date: DateKey; today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const entries = useLiveQuery(() => repo.dayEntries(props.date), null as EntryView[] | null)
</script>

<template>
  <section class="screen" :aria-label="archiveTitle(date, today)">
    <TopBar :title="archiveTitle(date, today)" nav="back" @nav="layers.close()" />
    <div class="content">
      <div class="pane">
        <TaskList v-if="entries" :entries="entries" :date="date" :today="today" readonly />
      </div>
    </div>
  </section>
</template>
