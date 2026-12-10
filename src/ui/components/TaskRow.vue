<script setup lang="ts">
import { computed } from 'vue'
import { carriedLabel, type DateKey, dueInfo } from '../../core/dates'
import type { EntryView } from '../../core/model'

/** `readonly`: an archived day, where nothing can be ticked or edited. */
const props = defineProps<{ entry: EntryView; today: DateKey; completing?: boolean; readonly?: boolean }>()
const emit = defineEmits<{ toggle: []; open: [] }>()

const checked = computed(() => props.entry.done || props.completing)

/** The supporting line: category, deadline and carry-over; a done task keeps only its category. */
const bits = computed(() => {
  const { entry, today } = props
  const out: Array<{ key: string; text: string; color?: number; icon?: string; tone?: string }> = []
  if (entry.category) out.push({ key: 'cat', text: entry.category.name, color: entry.category.colorIndex })
  if (entry.done) return out
  const due = dueInfo(entry.task.due, today)
  if (due) out.push({ key: 'due', text: due.text, icon: due.icon, tone: due.tone === 'normal' ? undefined : due.tone })
  const carried = entry.date < today && entry.carriedForward ? 'Riportata' : carriedLabel(entry.since, entry.date)
  if (carried) out.push({ key: 'carried', text: carried })
  return out
})
</script>

<template>
  <li class="row" :class="{ 'done-row': entry.done, completing }" :data-id="entry.id">
    <button
      class="check"
      role="checkbox"
      :aria-checked="checked"
      :aria-label="`${checked ? 'Segna da fare' : 'Segna come fatta'}: ${entry.task.title}`"
      :disabled="readonly"
      @click="emit('toggle')"
    >
      <span class="box"><span class="ms" aria-hidden="true">check</span></span>
    </button>
    <component :is="readonly ? 'div' : 'button'" class="row-main" @click="readonly || emit('open')">
      <span class="headline"><span>{{ entry.task.title }}</span></span>
      <span v-if="bits.length" class="supporting">
        <template v-for="(bit, i) in bits" :key="bit.key">
          <span v-if="i > 0" aria-hidden="true">·</span>
          <span class="meta" :class="bit.tone">
            <i v-if="bit.color" class="dot" :style="{ '--c': `var(--cat-${bit.color})` }"></i>
            <span v-if="bit.icon" class="ms" aria-hidden="true">{{ bit.icon }}</span>{{ bit.text }}
          </span>
        </template>
      </span>
    </component>
  </li>
</template>
