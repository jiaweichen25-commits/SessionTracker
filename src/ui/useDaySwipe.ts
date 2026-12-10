import { onMounted, onScopeDispose, readonly, type Ref, shallowRef } from 'vue'

const SWIPE_PX = 56
const DECIDE_PX = 8
/** A press held this long belongs to reordering (the list's drag delay), not to a swipe. */
export const LONG_PRESS_MS = 450

/**
 * Horizontal swipes on `el` change day: `dir` 1 is the next day (the finger moves left), -1 the previous one.
 * A gesture counts as horizontal when |dx| > 1.2·|dy|, and switches day past 56 px. `offset` follows the finger
 * while swiping, so the page can move with it; the click that ends a swipe is swallowed.
 */
export function useDaySwipe(el: Readonly<Ref<HTMLElement | null | undefined>>, onSwipe: (dir: 1 | -1) => void) {
  const offset = shallowRef(0)
  let gesture: { id: number; x: number; y: number; t: number; mode: 'swipe' | 'other' | null } | null = null
  let swallowClick = false

  function down(e: PointerEvent): void {
    if (e.button !== 0) return
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mode: null }
  }

  function move(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const dx = e.clientX - gesture.x
    const dy = e.clientY - gesture.y
    if (!gesture.mode && (Math.abs(dx) > DECIDE_PX || Math.abs(dy) > DECIDE_PX)) {
      const horizontal = Math.abs(dx) > 1.2 * Math.abs(dy)
      gesture.mode = horizontal && e.timeStamp - gesture.t < LONG_PRESS_MS ? 'swipe' : 'other'
      if (gesture.mode === 'swipe') {
        try {
          el.value?.setPointerCapture(gesture.id)
        } catch {
          /* pointer capture is a nicety */
        }
      }
    }
    if (gesture.mode === 'swipe') offset.value = dx
  }

  function end(e: PointerEvent): void {
    if (!gesture || e.pointerId !== gesture.id) return
    const dx = e.clientX - gesture.x
    if (gesture.mode === 'swipe') {
      swallowClick = true
      setTimeout(() => {
        swallowClick = false
      })
      if (e.type === 'pointerup' && Math.abs(dx) > SWIPE_PX) onSwipe(dx < 0 ? 1 : -1)
    }
    offset.value = 0
    gesture = null
  }

  function click(e: MouseEvent): void {
    if (!swallowClick) return
    e.stopPropagation()
    e.preventDefault()
  }

  let node: HTMLElement | null | undefined
  onMounted(() => {
    node = el.value
    if (!node) return
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', end)
    node.addEventListener('pointercancel', end)
    node.addEventListener('click', click, true)
  })
  onScopeDispose(() => {
    if (!node) return
    node.removeEventListener('pointerdown', down)
    node.removeEventListener('pointermove', move)
    node.removeEventListener('pointerup', end)
    node.removeEventListener('pointercancel', end)
    node.removeEventListener('click', click, true)
  })

  return { offset: readonly(offset) }
}
