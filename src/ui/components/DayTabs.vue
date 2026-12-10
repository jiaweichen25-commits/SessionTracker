<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'

const { labels, selected, panelId } = defineProps<{ labels: string[]; selected: number; panelId: string }>()
const emit = defineEmits<{ select: [index: number] }>()

/* Elements of the tabs and of their labels, filled by function refs (v-for refs carry no order guarantee). */
const tabEls: HTMLElement[] = []
const labelEls: HTMLElement[] = []
const indicatorEl = useTemplateRef<HTMLElement>('indicator')
const indicator = shallowRef({ left: 0, width: 0 })
/** The indicator slides between tabs, but its first placement is instant. */
const placed = shallowRef(false)
const indicatorStyle = computed(() => ({
  left: `${indicator.value.left}px`,
  width: `${indicator.value.width}px`,
  transition: placed.value ? undefined : 'none',
}))

/** The indicator is as wide as the selected label, under it. */
function measure(): void {
  const tab = tabEls[selected]
  const label = labelEls[selected]
  if (tab && label) indicator.value = { left: tab.offsetLeft + label.offsetLeft, width: label.offsetWidth }
}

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
    <span ref="indicator" class="tab-ind" aria-hidden="true" :style="indicatorStyle"></span>
  </div>
</template>
