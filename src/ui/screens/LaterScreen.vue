<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { type DateKey, dueInfo } from '../../core/dates'
import { groupLater } from '../../core/later'
import type { Category, Task } from '../../core/model'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useTaskSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** "Più avanti": long-term tasks grouped by category, each with "In oggi" to bring it into today. */
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

const data = useLiveQuery(
  async () => ({ tasks: await repo.laterTasks(), categories: await repo.categories() }),
  null as { tasks: Task[]; categories: Category[] } | null,
)
/** Groups ready to draw: the header's dot colour and, for each row, its deadline text and tone. */
const groups = computed(() =>
  data.value
    ? groupLater(data.value.tasks, data.value.categories).map(g => ({
        key: g.category?.id ?? 'none',
        label: g.label,
        count: g.tasks.length,
        dotStyle: g.category ? { '--c': `var(--cat-${g.category.colorIndex})` } : undefined,
        rows: g.tasks.map(task => {
          const due = dueInfo(task.due, today)
          return { task, due, tone: due && due.tone !== 'normal' ? due.tone : undefined }
        }),
      }))
    : null,
)
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
useFlip(pane, groups)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

async function bring(task: Task): Promise<void> {
  snackbar.show('Portata in oggi', await repo.bringToday(task.id))
}

function edit(task: Task): void {
  sheet.open({ mode: 'edit', dest: 'later', date: today, taskId: task.id })
}

function add(): void {
  sheet.open({ mode: 'new', dest: 'later', date: today, taskId: null })
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Più avanti">
    <TopBar title="Più avanti" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="onScroll">
      <div ref="pane" class="pane">
        <template v-if="groups && groups.length > 0">
          <template v-for="g in groups" :key="g.key">
            <h2 class="subhead"><i class="dot" :style="g.dotStyle"></i>{{ g.label }}<span class="count">{{ g.count }}</span></h2>
            <ul class="list">
              <li v-for="{ task, due, tone } in g.rows" :key="task.id" class="row later-row" :data-id="task.id">
                <button class="row-main" @click="edit(task)">
                  <span class="headline"><span>{{ task.title }}</span></span>
                  <span class="supporting">
                    <span v-if="due" class="meta" :class="tone"><span class="ms" aria-hidden="true">{{ due.icon }}</span>{{ due.text }}</span>
                    <span v-else class="meta">Senza scadenza</span>
                  </span>
                </button>
                <button class="btn tonal" :aria-label="`Porta in oggi: ${task.title}`" @click="bring(task)">In oggi</button>
              </li>
            </ul>
          </template>
        </template>
        <EmptyState
          v-else-if="groups"
          icon="event_upcoming"
          title="Niente in programma"
          text="Qui stanno le cose da fare più avanti, divise per categoria. Quando è il momento, le porti in oggi."
        />
      </div>
    </div>
    <Fab label="Nuova task in Più avanti" @click="add" />
  </section>
</template>
