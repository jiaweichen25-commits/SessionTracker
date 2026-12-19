<!--
  Una riga della lista di una giornata: la casella per spuntare, il titolo e la riga di supporto (Importante, categoria, scadenza, riporto).
  La usa TaskList. Un tocco sulla casella spunta la task, un tocco sul resto della riga la apre.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { carriedLabel, type DateKey, dueInfo } from '../../core/dates'
import type { Category, EntryView } from '../../core/model'
import CategoryMark from './CategoryMark.vue'

/**
 * `readonly`: un giorno archiviato, dove non si può spuntare né modificare niente.
 * `entry`: la voce del giorno, con la sua task e la categoria; `today`: la data di oggi, per i testi di scadenza e riporto;
 * `completing`: spuntata un attimo fa, si mostra già fatta durante l'animazione.
 * Emette `toggle` al tocco sulla casella e `open` al tocco sulla riga.
 */
const { entry, today, completing = false, readonly = false } = defineProps<{
  entry: EntryView
  today: DateKey
  completing?: boolean
  readonly?: boolean
}>()
const emit = defineEmits<{ toggle: []; open: [] }>()

const checked = computed(() => entry.done || completing)
/** Il nome della casella per lo screen reader: cosa farà il tocco, e su quale task. */
const checkLabel = computed(() => `${checked.value ? 'Segna da fare' : 'Segna come fatta'}: ${entry.task.title}`)
const rowClass = computed(() => ({ 'done-row': entry.done, completing }))

/**
 * La riga di supporto: Importante (con la campanella), categoria, scadenza e riporto; una task fatta tiene solo la categoria.
 * «Importante» resta salvato anche sulla task fatta: togliendo la spunta ricompare (spec 1.1 §7.3).
 */
const bits = computed(() => {
  const out: Array<{ key: string; text: string; category?: Category; icon?: string; tone?: string }> = []
  if (entry.task.important && !entry.done) out.push({ key: 'important', text: 'Importante', icon: 'notification_important', tone: 'important' })
  if (entry.category) out.push({ key: 'cat', text: entry.category.name, category: entry.category })
  if (entry.done) return out
  const due = dueInfo(entry.task.due, today)
  if (due) out.push({ key: 'due', text: due.text, icon: due.icon, tone: due.tone === 'normal' ? undefined : due.tone })
  // Nei giorni passati, una task già portata avanti dice "Riportata"; altrimenti, se viene da giorni prima, "Da ieri" o "Da N giorni".
  const carried = entry.date < today && entry.carriedForward ? 'Riportata' : carriedLabel(entry.since, entry.date)
  // Il riporto è viola (classe carried): portare avanti una task non è un errore. Il rosso resta per le scadenze mancate.
  if (carried) out.push({ key: 'carried', text: carried, tone: 'carried' })
  return out
})

/** Nel giorno archiviato la riga non si apre (e nel template non è nemmeno un pulsante). */
function open(): void {
  if (!readonly) emit('open')
}
</script>

<template>
  <li class="row" :class="rowClass" :data-id="entry.id">
    <button class="check" role="checkbox" :aria-checked="checked" :aria-label="checkLabel" :disabled="readonly" @click="emit('toggle')">
      <span class="box"><span class="ms" aria-hidden="true">check</span></span>
    </button>
    <component :is="readonly ? 'div' : 'button'" class="row-main" @click="open">
      <span class="headline"><span>{{ entry.task.title }}</span></span>
      <span v-if="bits.length" class="supporting">
        <template v-for="(bit, i) in bits" :key="bit.key">
          <span v-if="i > 0" aria-hidden="true">·</span>
          <span class="meta" :class="bit.tone">
            <CategoryMark v-if="bit.category" :shape="bit.category.shape" :color-index="bit.category.colorIndex" />
            <span v-if="bit.icon" class="ms" aria-hidden="true">{{ bit.icon }}</span>{{ bit.text }}
          </span>
        </template>
      </span>
    </component>
  </li>
</template>
