<script setup lang="ts">
import { computed } from 'vue'
import { addDays, type DateKey, nextMonday, shortDate } from '../../core/dates'

/** The deadline: tomorrow, next Monday, or a date from the picker ("Entro 18 dic"). A second tap clears it. */
const model = defineModel<DateKey | null>({ required: true })
const { today, labelledby } = defineProps<{ today: DateKey; labelledby: string }>()
const emit = defineEmits<{ pick: [] }>()

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const tomorrow = computed(() => addDays(today, 1))
const monday = computed(() => nextMonday(today))
const mondayLabel = computed(() => capitalize(shortDate(monday.value, today)))
const custom = computed(() => (model.value && model.value !== tomorrow.value && model.value !== monday.value ? model.value : null))
const customLabel = computed(() => (custom.value ? `${custom.value < today ? 'Scaduta' : 'Entro'} ${shortDate(custom.value, today)}` : ''))

function toggle(k: DateKey): void {
  model.value = model.value === k ? null : k
}
</script>

<template>
  <div class="chips" role="group" :aria-labelledby="labelledby">
    <button class="chip" :aria-pressed="model === tomorrow" @click="toggle(tomorrow)"><span class="ms chk" aria-hidden="true">check</span>Domani</button>
    <button class="chip" :aria-pressed="model === monday" @click="toggle(monday)"><span class="ms chk" aria-hidden="true">check</span>{{ mondayLabel }}</button>
    <button v-if="custom" class="chip" aria-pressed="true" @click="emit('pick')"><span class="ms chk" aria-hidden="true">check</span>{{ customLabel }}</button>
    <button v-else class="chip assist" @click="emit('pick')"><span class="ms" aria-hidden="true">calendar_month</span>Scegli data</button>
  </div>
</template>
