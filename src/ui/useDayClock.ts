import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { onScopeDispose, readonly, type Ref, shallowRef } from 'vue'
import type { DateKey } from '../core/dates'
import { useRepo } from './repo'

/** Milliseconds from `now` to the next local midnight. */
function untilMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()
}

/**
 * Today's date, kept current: checked just after midnight, when the page becomes visible again and when Android
 * resumes the app. When the day changes the carry-over runs first, so the new day opens with yesterday's open tasks.
 */
export function useDayClock(): Readonly<Ref<DateKey>> {
  const repo = useRepo()
  const today = shallowRef(repo.today())
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  async function check(): Promise<void> {
    const day = repo.today()
    if (day !== today.value) {
      try {
        await repo.runRollover()
      } catch (err) {
        console.error(err)
      }
      today.value = day
    }
    schedule()
  }

  function schedule(): void {
    clearTimeout(timer)
    if (!stopped) timer = setTimeout(() => void check(), untilMidnight(new Date()) + 1000)
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') void check()
  }
  document.addEventListener('visibilitychange', onVisibility)
  const resume = Capacitor.isNativePlatform() ? App.addListener('resume', () => void check()) : null
  schedule()

  onScopeDispose(() => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    void resume?.then(handle => handle.remove())
  })
  return readonly(today)
}
