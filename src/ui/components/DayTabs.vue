<!--
  Le tre tab in cima alla giornata (l'altro ieri, ieri, oggi), con l'indicatore che scivola sotto l'etichetta scelta.
  La usa DayScreen. Con la tastiera, le frecce destra e sinistra passano alla tab vicina.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'

/**
 * `labels`: i testi delle tab, dalla più vecchia a oggi; `selected`: l'indice della tab scelta;
 * `panelId`: id del contenuto che le tab controllano. Emette `select` con l'indice della tab da mostrare.
 */
const { labels, selected, panelId } = defineProps<{ labels: string[]; selected: number; panelId: string }>()
const emit = defineEmits<{ select: [index: number] }>()

/* Gli elementi delle tab e delle loro etichette, riempiti da ref a funzione (i ref dentro un v-for non garantiscono l'ordine). */
const tabEls: HTMLElement[] = []
const labelEls: HTMLElement[] = []
const indicatorEl = useTemplateRef<HTMLElement>('indicator')
/** Posizione e larghezza dell'indicatore, in pixel. */
const indicator = shallowRef({ left: 0, width: 0 })
/** L'indicatore scivola tra le tab, ma il suo primo posizionamento è istantaneo. */
const placed = shallowRef(false)
const indicatorStyle = computed(() => ({
  left: `${indicator.value.left}px`,
  width: `${indicator.value.width}px`,
  transition: placed.value ? undefined : 'none',
}))

/** L'indicatore è largo quanto l'etichetta scelta, e sta sotto di lei. */
function measure(): void {
  const tab = tabEls[selected]
  const label = labelEls[selected]
  if (tab && label) indicator.value = { left: tab.offsetLeft + label.offsetLeft, width: label.offsetWidth }
}

/** Frecce destra e sinistra: la tab vicina (ai bordi si ferma, non ricomincia dall'altro capo), e il fuoco la segue. */
function onKey(e: KeyboardEvent): void {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  const i = Math.max(0, Math.min(labels.length - 1, selected + (e.key === 'ArrowRight' ? 1 : -1)))
  emit('select', i)
  void nextTick(() => tabEls[i]?.focus())
}

watch(
  () => selected,
  () => nextTick(measure),
)
onMounted(async () => {
  measure()
  // Si rimisura quando il font è caricato (le etichette cambiano larghezza) e quando cambia la finestra.
  void document.fonts?.ready.then(measure)
  addEventListener('resize', measure)
  await nextTick()
  void indicatorEl.value?.offsetWidth // il browser fissa la prima posizione prima che si accendano le transizioni
  placed.value = true
})
onUnmounted(() => removeEventListener('resize', measure))
</script>

<template>
  <div class="tabs" role="tablist" aria-label="Ultimi tre giorni" @keydown="onKey">
    <button
      v-for="(label, i) in labels"
      :key="i"
      :ref="el => (tabEls[i] = el as HTMLElement)"
      class="tab"
      role="tab"
      :aria-selected="i === selected"
      :tabindex="i === selected ? 0 : -1"
      :aria-controls="panelId"
      @click="emit('select', i)"
    >
      <span :ref="el => (labelEls[i] = el as HTMLElement)">{{ label }}</span>
    </button>
    <span ref="indicator" class="tab-ind" aria-hidden="true" :style="indicatorStyle"></span>
  </div>
</template>
