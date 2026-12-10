import { onUpdated, type Ref, watch, type WatchSource } from 'vue'
import { EMPHASIZED, play, reducedMotion, STANDARD } from './motion'

/** A row that just arrived (saved, brought back, restored) comes into view and lights up for a moment. */
export function flashRow(el: HTMLElement): void {
  el.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
  if (reducedMotion()) return
  el.classList.add('flash')
  setTimeout(() => el.classList.remove('flash'), 900)
}

/**
 * FLIP for the rows ([data-id]) inside `root`: when `source` changes, rows slide from their old place to the new one
 * (260 ms, emphasized) and new rows fade in (200 ms) and flash. `enabled` can skip a change, such as a change of day.
 */
export function useFlip(root: Ref<HTMLElement | undefined>, source: WatchSource<unknown>, enabled: () => boolean = () => true): void {
  let before: Map<string, number> | null = null
  watch(
    source,
    () => {
      before = enabled() && root.value
        ? new Map([...root.value.querySelectorAll<HTMLElement>('[data-id]')].map(el => [el.dataset.id!, el.getBoundingClientRect().top]))
        : null
    },
    { flush: 'pre' },
  )
  onUpdated(() => {
    const was = before
    before = null
    if (!was || !root.value) return
    for (const el of root.value.querySelectorAll<HTMLElement>('[data-id]')) {
      const top = was.get(el.dataset.id!)
      const now = el.getBoundingClientRect().top
      if (top === undefined) {
        play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: STANDARD })
        flashRow(el)
      } else if (Math.abs(top - now) > 1) {
        play(el, [{ transform: `translateY(${top - now}px)` }, { transform: 'none' }], { duration: 260, easing: EMPHASIZED })
      }
    }
  })
}
