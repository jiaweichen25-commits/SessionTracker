<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{ labels: string[]; selected: number; panelId: string }>()
const emit = defineEmits<{ select: [index: number] }>()

const tabEls: HTMLElement[] = []
const labelEls: HTMLElement[] = []
const indicator = ref({ left: 0, width: 0 })
const indicatorEl = ref<HTMLElement>()
/** The indicator slides between tabs, but its first placement is instant. */
const placed = ref(false)

/** The indicator is as wide as the selected label, under it. */
function measure(): void {
  const tab = tabEls[props.selected]
  const label = labelEls[props.selected]
  if (tab && label) indicator.value = { left: tab.offsetLeft + label.offsetLeft, width: label.offsetWidth }
}

function onKey(e: KeyboardEvent): void {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  const i = Math.max(0, Math.min(props.labels.length - 1, props.selected + (e.key === 'ArrowRight' ? 1 : -1)))
  emit('select', i)
  void nextTick(() => tabEls[i]?.focus())
}

watch(
  () => props.selected,
  () => nextTick(measure),
)
onMounted(async () => {
  measure()
  void document.fonts?.ready.then(measure)
  addEventListener('resize', measure)
  await nextTick()
  void indicatorEl.value?.offsetWidth // the browser takes the first position before transitions turn on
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
    <span
      ref="indicatorEl"
      class="tab-ind"
      aria-hidden="true"
      :style="{ left: `${indicator.left}px`, width: `${indicator.width}px`, transition: placed ? undefined : 'none' }"
    ></span>
  </div>
</template>
