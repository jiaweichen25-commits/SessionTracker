<!--
  La scelta della scadenza nel pannello della task: "Domani", il prossimo lunedì, o una data dal selettore.
  La usa TaskSheet, con v-model sulla scadenza; per scegliere una data emette `pick` e TaskSheet apre DatePickerDialog.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { addDays, type DateKey, nextMonday, shortDate } from '../../core/dates'

/**
 * La scadenza: domani, il prossimo lunedì, o una data dal selettore ("Entro 18 dic"). Un secondo tocco su Domani
 * o sul lunedì la toglie; il chip della data scelta invece riapre il selettore.
 * v-model: la scadenza o null; `today`: la data di oggi; `labelledby`: id dell'etichetta "Scadenza".
 * Emette `pick` quando serve il selettore di data.
 */
const model = defineModel<DateKey | null>({ required: true })
const { today, labelledby } = defineProps<{ today: DateKey; labelledby: string }>()
const emit = defineEmits<{ pick: [] }>()

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const tomorrow = computed(() => addDays(today, 1))
const monday = computed(() => nextMonday(today))
const mondayLabel = computed(() => capitalize(shortDate(monday.value, today)))
/** La scadenza quando non è né domani né lunedì: allora ha un chip suo, con la data. */
const custom = computed(() => (model.value && model.value !== tomorrow.value && model.value !== monday.value ? model.value : null))
/** "Entro 18 dic", oppure "Scaduta …" se la data è già passata. */
const customLabel = computed(() => (custom.value ? `${custom.value < today ? 'Scaduta' : 'Entro'} ${shortDate(custom.value, today)}` : ''))

/** Sceglie la data del chip; se era già quella, la toglie. */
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
