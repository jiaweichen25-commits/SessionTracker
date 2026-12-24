/**
 * Il punto dell'audio caricato che scorre da solo mentre suona, per la barra del lettore e per la barretta. Non lo chiede di continuo
 * al lettore: tra uno stato e l'altro lo calcola dal tempo passato (core/audio.ts, positionAt).
 */
import { onScopeDispose, readonly, type Ref, ref, watch } from 'vue'
import { positionAt } from '../core/audio'
import { usePlayer } from './player'

/** Ogni quanto si ricalcola mentre suona. */
const TICK_MS = 250

/** Il punto in millisecondi; finché il lettore non risponde è quello della scheda, 0 se non c'è niente di caricato. */
export function usePosition(): Readonly<Ref<number>> {
  const { state, doc } = usePlayer()
  const position = ref(0)
  let timer: ReturnType<typeof setInterval> | undefined

  const update = (): void => {
    position.value = state.value ? positionAt(state.value, Date.now()) : (doc.value?.lastPositionMs ?? 0)
  }
  watch(
    [state, doc],
    () => {
      clearInterval(timer)
      update()
      if (state.value?.playing) timer = setInterval(update, TICK_MS)
    },
    { immediate: true },
  )
  onScopeDispose(() => clearInterval(timer))
  return readonly(position)
}
