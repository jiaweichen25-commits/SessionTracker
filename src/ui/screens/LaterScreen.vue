<!--
  Schermata Più avanti: le task a lungo termine, divise per categoria, con la scadenza più vicina in alto e quelle senza scadenza in fondo.
  Si apre dal menù laterale, voce "Più avanti".
  "In oggi" porta una task nella giornata di oggi, un tocco sulla riga la modifica e il FAB ne crea una nuova qui.
-->
<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { type DateKey, dueInfo } from '../../core/dates'
import { groupLater } from '../../core/later'
import type { Category, Task } from '../../core/model'
import CategoryMark from '../components/CategoryMark.vue'
import EmptyState from '../components/EmptyState.vue'
import Fab from '../components/Fab.vue'
import LaterIcon from '../components/LaterIcon.vue'
import TopBar from '../components/TopBar.vue'
import { useLayers } from '../layers'
import { useRepo } from '../repo'
import { useTaskSheet } from '../sheets'
import { useSnackbar } from '../snackbar'
import { useFlip } from '../useFlip'
import { useLiveQuery } from '../useLiveQuery'

/** "Più avanti": task a lungo termine divise per categoria, ognuna con "In oggi" per portarla nella giornata di oggi. */
// Prop: `today`, la data di oggi; serve per il testo e il colore delle scadenze ("Entro dom 13").
const { today } = defineProps<{ today: DateKey }>()

const repo = useRepo()
const layers = useLayers()
const snackbar = useSnackbar()
const sheet = useTaskSheet()

// Le task di Più avanti e le categorie, lette insieme; null finché il database non risponde (intanto niente stato vuoto).
const data = useLiveQuery(
  async () => ({ tasks: await repo.laterTasks(), categories: await repo.categories('task') }),
  null as { tasks: Task[]; categories: Category[] } | null,
)
/** Gruppi pronti da disegnare: la categoria (per il segno nell'intestazione; nessuna per "Senza categoria") e, per ogni riga, il testo e il tono della scadenza. */
const groups = computed(() =>
  data.value
    ? groupLater(data.value.tasks, data.value.categories).map(g => ({
        // 'none' è il gruppo finale "Senza categoria".
        key: g.category?.id ?? 'none',
        label: g.label,
        count: g.tasks.length,
        category: g.category,
        rows: g.tasks.map(task => {
          const due = dueInfo(task.due, today)
          // Il tono diventa una classe CSS solo se è 'warn' (entro 2 giorni) o 'late' (scaduta).
          return { task, due, tone: due && due.tone !== 'normal' ? due.tone : undefined }
        }),
      }))
    : null,
)
// Vero quando la lista è scorsa in giù: la barra in alto cambia sfondo (classe `scrolled`).
const scrolled = shallowRef(false)
const pane = useTemplateRef<HTMLElement>('pane')
// Animazione delle righe (useFlip): quando i gruppi cambiano, le righe ([data-id]) scivolano al nuovo posto e quelle nuove compaiono con un lampo.
useFlip(pane, groups)

function onScroll(e: Event): void {
  scrolled.value = (e.target as HTMLElement).scrollTop > 0
}

// "In oggi": la task va in fondo alle da fare di oggi; la snackbar "Portata in oggi" offre Annulla.
async function bring(task: Task): Promise<void> {
  snackbar.show('Portata in oggi', await repo.bringToday(task.id))
}

// Un tocco sulla riga apre il pannello Modifica task.
function edit(task: Task): void {
  sheet.open({ mode: 'edit', dest: 'later', date: today, taskId: task.id })
}

// Il FAB apre il pannello Nuova task in Più avanti.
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
            <h2 class="subhead"><CategoryMark v-if="g.category" :shape="g.category.shape" :color-index="g.category.colorIndex" />{{ g.label }}<span class="count">{{ g.count }}</span></h2>
            <ul class="list">
              <li v-for="{ task, due, tone } in g.rows" :key="task.id" class="row later-row" :data-id="task.id">
                <button class="row-main" @click="edit(task)">
                  <span class="headline"><span>{{ task.title }}</span></span>
                  <span class="supporting">
                    <template v-if="task.important">
                      <span class="meta important"><span class="ms" aria-hidden="true">notification_important</span>Importante</span>
                      <span aria-hidden="true">·</span>
                    </template>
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
          icon="task_alt"
          title="Niente in programma"
          text="Qui stanno le cose da fare più avanti, divise per categoria. Quando è il momento, le porti in oggi."
        >
          <template #icon><LaterIcon :size="40" /></template>
        </EmptyState>
      </div>
    </div>
    <Fab label="Nuova task in Più avanti" @click="add" />
  </section>
</template>
