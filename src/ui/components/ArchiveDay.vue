<script setup lang="ts">
import { computed } from 'vue'
import { archiveTitle, type DateKey } from '../../core/dates'
import type { EntryView } from '../../core/model'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useLiveQuery } from '../useLiveQuery'
import TaskList from './TaskList.vue'
import TopBar from './TopBar.vue'

/** An archived day, read-only: the same list as the day, without active checkboxes, editing or reordering. */
const { date, today } = defineProps<{ date: DateKey; today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
/* The parent keys this component by date, so the query is created for one day and never needs to change. */
const entries = useLiveQuery(() => repo.dayEntries(date), null as EntryView[] | null)
const title = computed(() => archiveTitle(date, today))
</script>

<template>
  <section class="screen" :aria-label="title">
    <TopBar :title="title" nav="back" @nav="layers.close()" />
    <div class="content">
      <div class="pane">
        <TaskList v-if="entries" :entries="entries" :date="date" :today="today" readonly />
      </div>
    </div>
  </section>
</template>
