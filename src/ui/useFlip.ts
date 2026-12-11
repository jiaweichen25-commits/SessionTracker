/**
 * L'animazione FLIP delle righe: quando una lista cambia, ogni riga parte dal vecchio posto e scivola al nuovo,
 * e le righe nuove compaiono con un lampo. La usano TaskList e le schermate Più avanti, Note e Cestino.
 */

import { onUpdated, type Ref, watch, type WatchSource } from 'vue'
import { EMPHASIZED, play, reducedMotion, STANDARD } from './motion'

/** Una riga appena arrivata (salvata, tornata indietro, ripristinata) entra in vista e si illumina per un momento. */
export function flashRow(el: HTMLElement): void {
  el.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
  if (reducedMotion()) return
  el.classList.add('flash')
  // 900 ms: quanto dura l'animazione .flash in base.css.
  setTimeout(() => el.classList.remove('flash'), 900)
}

export interface FlipOptions {
  /** Chiamata prima di ogni cambiamento: false salta l'animazione per quel cambiamento (un cambio di giorno ha il suo movimento). */
  enabled?: () => boolean
}

/**
 * FLIP per le righe ([data-id]) dentro `root`: quando `source` cambia, le righe scivolano dal vecchio posto al nuovo
 * (260 ms, curva enfatizzata) e quelle nuove compaiono in dissolvenza (200 ms) con un lampo.
 */
export function useFlip(root: Readonly<Ref<HTMLElement | null | undefined>>, source: WatchSource<unknown>, options: FlipOptions = {}): void {
  const { enabled = () => true } = options
  // La posizione verticale di ogni riga prima del cambiamento, per id; null quando non c'è niente da animare.
  let before: Map<string, number> | null = null
  // flush 'pre': si misura prima che Vue aggiorni il DOM, quando le righe sono ancora al vecchio posto.
  watch(
    source,
    (_now, previous) => {
      // Il primo risultato (prima c'era null, i dati non erano ancora arrivati) non ha righe "nuove": niente lampi né salti.
      const ok = enabled()
      before = ok && previous != null && root.value
        ? new Map([...root.value.querySelectorAll<HTMLElement>('[data-id]')].map(el => [el.dataset.id!, el.getBoundingClientRect().top]))
        : null
    },
    { flush: 'pre' },
  )
  // Dopo l'aggiornamento: ogni riga spostata riparte dalla vecchia altezza e scivola al suo posto nuovo.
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
