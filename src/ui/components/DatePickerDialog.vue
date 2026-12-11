<!--
  Il selettore di data Material per la scadenza di una task, in un dialog sopra il pannello.
  Lo usa TaskSheet: sta sul livello 'dialog' e scrive la data nel v-model solo con OK.
-->
<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { type DateKey, fromKey, longDate, mediumDate, monthTitle, toKey } from '../../core/dates'
import { useLayers } from '../layers'

/**
 * Il selettore di data Material per una scadenza: le settimane iniziano di lunedì, i giorni prima di oggi non si possono scegliere.
 * v-model: la scadenza o null; `today`: la data di oggi; `open`: dialog visibile.
 * Non emette eventi: OK, Annulla e il tocco sullo scrim chiudono il livello 'dialog'.
 */
const model = defineModel<DateKey | null>({ required: true })
const { today, open } = defineProps<{ today: DateKey; open: boolean }>()

/** Le iniziali dei giorni, da lunedì a domenica. */
const WEEK = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const layers = useLayers()
const supId = useId()
const dialog = useTemplateRef<HTMLElement>('dialog')
/** Il giorno toccato, non ancora confermato con OK. */
const selected = shallowRef<DateKey | null>(null)
/** Il primo giorno del mese mostrato (lo imposta ogni apertura). */
const month = shallowRef(new Date())

/* Ogni apertura riparte dalla scadenza attuale (se non è passata) e mostra il suo mese. */
watch(
  () => open,
  async isOpen => {
    if (!isOpen) return
    selected.value = model.value && model.value >= today ? model.value : null
    const shown = fromKey(selected.value ?? today)
    month.value = new Date(shown.getFullYear(), shown.getMonth(), 1)
    await nextTick()
    dialog.value?.focus({ preventScroll: true })
  },
  { immediate: true },
)

const year = computed(() => month.value.getFullYear())
const monthIndex = computed(() => month.value.getMonth())
const monthLabel = computed(() => monthTitle(year.value, monthIndex.value))
const selectedLabel = computed(() => (selected.value ? mediumDate(selected.value) : 'Nessuna data'))
/** Celle vuote prima del giorno 1, con il lunedì come prima colonna. */
const leading = computed(() => (month.value.getDay() + 6) % 7)
/** I giorni del mese per la griglia, ognuno con il nome completo per lo screen reader e i suoi stati (oggi, passato, scelto). */
const days = computed(() => {
  const count = new Date(year.value, monthIndex.value + 1, 0).getDate()
  return Array.from({ length: count }, (_, i) => {
    const key = toKey(new Date(year.value, monthIndex.value, i + 1))
    return { key, n: i + 1, label: longDate(key), isToday: key === today, past: key < today, chosen: selected.value === key }
  })
})
/** Non si torna ai mesi prima di quello di oggi. */
const canGoBack = computed(() => {
  const t = fromKey(today)
  return year.value * 12 + monthIndex.value > t.getFullYear() * 12 + t.getMonth()
})

function shift(delta: number): void {
  month.value = new Date(year.value, monthIndex.value + delta, 1)
}

/** OK: scrive la data scelta nel v-model e chiude il dialog. */
function confirm(): void {
  if (!selected.value) return
  model.value = selected.value
  layers.close()
}
</script>

<template>
  <div class="scrim dp-scrim" :class="{ show: open }" @click="layers.close()"></div>
  <section ref="dialog" class="dp" :class="{ open }" role="dialog" aria-modal="true" :aria-labelledby="supId" tabindex="-1" :inert="!open">
    <div class="dp-top">
      <div :id="supId" class="dp-sup">Scegli la scadenza</div>
      <div class="dp-sel">{{ selectedLabel }}</div>
    </div>
    <div class="dp-bar">
      <span>{{ monthLabel }}</span><span class="grow"></span>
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
        :class="{ today: d.isToday }"
        :data-k="d.key"
        :aria-selected="d.chosen"
        :aria-label="d.label"
        :disabled="d.past"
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
