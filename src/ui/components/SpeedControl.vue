<!--
  La velocità nel lettore degli audio (spec Audio §7.4). Chiusa è solo il numero: un tocco passa alla velocità dopo, in giro.
  Tenendolo premuto si allunga in una barra, che si trascina subito, senza staccare il dito, o dopo; si richiude toccando altrove.
  La usa PlayerScreen.vue, che cambia la velocità a ogni passo (`change`) e la salva quando si è scelto (`keep`).
-->
<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { clampSpeed, nextSpeed, SPEED_MAX, SPEED_MIN, SPEED_STEP, speedLabel } from '../../core/audio'
import { LONG_PRESS_MS } from '../useDaySwipe'

/** La velocità scelta per l'audio, mai lo 0,5× di «Riascolta piano». */
const { speed } = defineProps<{ speed: number }>()
const emit = defineEmits<{
  /** Una velocità nuova, a ogni passo mentre si trascina. */
  change: [v: number]
  /** La velocità scelta: al tocco, o quando si stacca il dito. */
  keep: [v: number]
}>()

/** Oltre questo spostamento (px) prima che la barra si apra, il dito non sta tenendo premuto. */
const MOVE_TOLERANCE = 10

const open = shallowRef(false)
const range = useTemplateRef<HTMLInputElement>('range')
/** La velocità mostrata: mentre si trascina è quella sotto il dito, perché il lettore risponde un attimo dopo e la riporterebbe indietro. */
const shown = shallowRef(speed)
let dragging = false
watch(
  () => speed,
  v => {
    if (!dragging) shown.value = v
  },
)
const label = computed(() => speedLabel(shown.value))
/** Quanta parte della barra è piena, da 0 a 100. */
const filled = computed(() => ((shown.value - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100)

/** Il dito sul numero: da dove è partito e con che velocità; null se non c'è. */
let from: { x: number; speed: number } | null = null
let timer: ReturnType<typeof setTimeout> | undefined
/** Vero da quando la barra si apre sotto il dito: il clic che arriva alla fine non è un tocco. */
let held = false

function change(v: number): void {
  if (v === shown.value) return
  shown.value = v
  emit('change', v)
}

function onDown(e: PointerEvent): void {
  if (e.button !== 0) return
  held = false
  from = { x: e.clientX, speed: shown.value }
  // Il dito può uscire dal numero, trascinando: gli eventi devono arrivare ancora qui.
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  timer = setTimeout(() => {
    held = dragging = true
    open.value = true
  }, LONG_PRESS_MS)
}

function onMove(e: PointerEvent): void {
  if (!from) return
  const dx = e.clientX - from.x
  if (!held) {
    if (Math.abs(dx) > MOVE_TOLERANCE) endHold()
    return
  }
  const width = range.value?.clientWidth ?? 0
  // Il dito parte dal numero, non dalla barra: conta quanto si sposta, non dov'è.
  if (width > 0) change(clampSpeed(from.speed + (dx / width) * (SPEED_MAX - SPEED_MIN)))
}

/** Il dito si è staccato: se ha trascinato, la velocità è scelta. */
function endHold(): void {
  clearTimeout(timer)
  if (from && held && shown.value !== from.speed) emit('keep', shown.value)
  from = null
  dragging = false
}

function onClick(): void {
  if (held) {
    held = false
    return
  }
  const v = nextSpeed(shown.value)
  change(v)
  emit('keep', v)
}

/** Su Android arriva durante la pressione lunga; dalla tastiera (tasto menù, Maiusc+F10) è il modo di aprire la barra. */
async function onMenu(e: Event): Promise<void> {
  e.preventDefault()
  open.value = true
  if (from) {
    held = dragging = true
    return
  }
  await nextTick()
  range.value?.focus({ preventScroll: true })
}

const valueOf = (e: Event): number => clampSpeed(Number((e.target as HTMLInputElement).value))
function onRange(e: Event): void {
  dragging = true
  change(valueOf(e))
}
function onRangeEnd(e: Event): void {
  dragging = false
  emit('keep', valueOf(e))
}

/* Aperta, si chiude toccando un altro punto. */
const box = useTemplateRef<HTMLElement>('box')
function onOutside(e: Event): void {
  if (!box.value?.contains(e.target as Node)) open.value = false
}
watch(open, isOpen => {
  if (isOpen) document.addEventListener('pointerdown', onOutside)
  else document.removeEventListener('pointerdown', onOutside)
})
onScopeDispose(() => {
  clearTimeout(timer)
  document.removeEventListener('pointerdown', onOutside)
})
</script>

<template>
  <div ref="box" class="speed" :class="{ open }">
    <button
      :aria-label="`Velocità ${label}`"
      :aria-expanded="open"
      aria-description="Tieni premuto per regolarla trascinando"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="endHold"
      @pointercancel="endHold"
      @contextmenu="onMenu"
      @click="onClick"
    >
      {{ label }}
    </button>
    <input
      ref="range"
      class="range"
      type="range"
      aria-label="Regola la velocità"
      :min="SPEED_MIN"
      :max="SPEED_MAX"
      :step="SPEED_STEP"
      :value="shown"
      :aria-valuetext="label"
      :style="{ '--p': `${filled}%` }"
      @input="onRange"
      @change="onRangeEnd"
    />
  </div>
</template>

<style scoped>
/* Chiusa è solo il numero; aperta si allunga e mostra la barra da trascinare */
.speed{display:flex;align-items:center;flex:0 1 64px;min-width:0;height:48px;border-radius:24px;overflow:hidden;transition:flex-basis .25s var(--ease-std),background-color .2s}
.speed.open{flex-basis:100%;background:var(--surface-c-high)}
button{position:relative;flex:none;width:64px;height:48px;border-radius:24px;text-align:center;font:500 16px/24px Roboto;color:var(--on-surface);font-variant-numeric:tabular-nums;touch-action:none;user-select:none;-webkit-touch-callout:none}
button::before{content:"";position:absolute;inset:0;border-radius:inherit;background:currentColor;opacity:0;transition:opacity .15s}
button:active::before{opacity:.12}
.range{flex:1;min-width:0;margin-right:20px;visibility:hidden}
.open .range{visibility:visible}
@media (prefers-reduced-motion:reduce){.speed{transition:none}}
</style>
