<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { type DateKey, fromKey, longDate, mediumDate, monthTitle, toKey } from '../../core/dates'
import { useLayers } from '../layers'

/** The Material date picker for a deadline: weeks start on Monday, days before today cannot be chosen. */
const model = defineModel<DateKey | null>({ required: true })
const props = defineProps<{ today: DateKey; open: boolean }>()

const WEEK = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const layers = useLayers()
const supId = useId()
const el = ref<HTMLElement>()
const selected = ref<DateKey | null>(null)
const month = ref(new Date())

watch(
  () => props.open,
  async open => {
    if (!open) return
    selected.value = model.value && model.value >= props.today ? model.value : null
    const shown = fromKey(selected.value ?? props.today)
    month.value = new Date(shown.getFullYear(), shown.getMonth(), 1)
    await nextTick()
    el.value?.focus({ preventScroll: true })
  },
  { immediate: true },
)

const year = computed(() => month.value.getFullYear())
const monthIndex = computed(() => month.value.getMonth())
/** Empty cells before the 1st, with Monday as the first column. */
const leading = computed(() => (month.value.getDay() + 6) % 7)
const days = computed(() => {
  const count = new Date(year.value, monthIndex.value + 1, 0).getDate()
  return Array.from({ length: count }, (_, i) => {
    const key = toKey(new Date(year.value, monthIndex.value, i + 1))
    return { key, n: i + 1, label: longDate(key) }
  })
})
const canGoBack = computed(() => {
  const t = fromKey(props.today)
  return year.value * 12 + monthIndex.value > t.getFullYear() * 12 + t.getMonth()
})

function shift(delta: number): void {
  month.value = new Date(year.value, monthIndex.value + delta, 1)
}

function confirm(): void {
  if (!selected.value) return
  model.value = selected.value
  layers.close()
}
</script>

<template>
  <div class="scrim dp-scrim" :class="{ show: open }" @click="layers.close()"></div>
  <section ref="el" class="dp" :class="{ open }" role="dialog" aria-modal="true" :aria-labelledby="supId" tabindex="-1" :inert="!open">
    <div class="dp-top">
      <div :id="supId" class="dp-sup">Scegli la scadenza</div>
      <div class="dp-sel">{{ selected ? mediumDate(selected) : 'Nessuna data' }}</div>
    </div>
    <div class="dp-bar">
      <span>{{ monthTitle(year, monthIndex) }}</span><span class="grow"></span>
      <button class="icon-btn" aria-label="Mese precedente" :disabled="!canGoBack" @click="shift(-1)">
        <span class="ms" aria-hidden="true">chevron_left</span>
      </button>
      <button class="icon-btn" aria-label="Mese successivo" @click="shift(1)"><span class="ms" aria-hidden="true">chevron_right</span></button>
    </div>
    <div class="dp-grid">
      <span v-for="(w, i) in WEEK" :key="`w${i}`" class="dp-wd" aria-hidden="true">{{ w }}</span>
      <span v-for="i in leading" :key="`e${i}`"></span>
      <button
        v-for="d in days"
        :key="d.key"
        class="dp-day"
        :class="{ today: d.key === today }"
        :data-k="d.key"
        :aria-selected="selected === d.key"
        :aria-label="d.label"
        :disabled="d.key < today"
        @click="selected = d.key"
      >
        {{ d.n }}
      </button>
    </div>
    <div class="dp-foot">
      <button class="btn text" @click="layers.close()">Annulla</button>
      <button class="btn text" :disabled="!selected" @click="confirm">OK</button>
    </div>
  </section>
</template>
