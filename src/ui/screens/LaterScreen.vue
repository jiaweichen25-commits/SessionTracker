<script setup lang="ts">
import { computed, ref } from 'vue'
import { type DateKey, dueInfo } from '../../core/dates'
import { groupLater } from '../../core/later'
import type { Category, Task } from '../../core/model'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useSnackbar } from '../snackbar'
import { useTaskSheet } from '../taskSheet'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** "Più avanti": long-term tasks grouped by category, each with "In oggi" to bring it into today. */
const props = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

const data = useLiveQuery(
  async () => ({ tasks: await repo.laterTasks(), categories: await repo.categories() }),
  null as { tasks: Task[]; categories: Category[] } | null,
)
const groups = computed(() =>
  data.value
    ? groupLater(data.value.tasks, data.value.categories).map(g => ({
        ...g,
        rows: g.tasks.map(task => ({ task, due: dueInfo(task.due, props.today) })),
      }))
    : null,
)
const scrolled = ref(false)
const pane = ref<HTMLElement>()
useFlip(pane, groups)

async function bring(task: Task): Promise<void> {
  snackbar.show('Portata in oggi', await repo.bringToday(task.id))
}

function edit(task: Task): void {
  sheet.open({ mode: 'edit', dest: 'later', date: props.today, taskId: task.id })
}

function add(): void {
  sheet.open({ mode: 'new', dest: 'later', date: props.today, taskId: null })
}
</script>

<template>
  <section class="screen" :class="{ scrolled }" aria-label="Più avanti">
    <TopBar title="Più avanti" nav="back" @nav="layers.close()" />
    <div class="content" @scroll="scrolled = ($event.target as HTMLElement).scrollTop > 0">
      <div ref="pane" class="pane">
        <template v-if="groups && groups.length > 0">
          <template v-for="g in groups" :key="g.category?.id ?? 'none'">
            <h2 class="subhead"><i class="dot" :style="g.category ? { '--c': `var(--cat-${g.category.colorIndex})` } : undefined"></i>{{ g.label }}<span class="count">{{ g.tasks.length }}</span></h2>
            <ul class="list">
              <li v-for="{ task, due } in g.rows" :key="task.id" class="row later-row" :data-id="task.id">
                <button class="row-main" @click="edit(task)">
                  <span class="headline"><span>{{ task.title }}</span></span>
                  <span class="supporting">
                    <span v-if="due" class="meta" :class="due.tone === 'normal' ? undefined : due.tone">
                      <span class="ms" aria-hidden="true">{{ due.icon }}</span>{{ due.text }}
                    </span>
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
