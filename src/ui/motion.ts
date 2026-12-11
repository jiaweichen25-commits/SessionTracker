/**
 * Le curve di movimento e le funzioni per le animazioni fatte da codice, che rispettano «riduci animazioni» del telefono.
 * Le usano useFlip, DayScreen, TaskList, NoteSheet e TaskSheet; le animazioni in CSS usano invece le variabili --ease-*.
 */

/** Curve di easing di DESIGN.md: enfatizzata (entrate), standard, accelerata (uscite). */
export const EMPHASIZED = 'cubic-bezier(.05,.7,.1,1)'
export const STANDARD = 'cubic-bezier(.2,0,0,1)'
export const ACCELERATE = 'cubic-bezier(.3,0,.8,.15)'

/** Vero quando il telefono chiede animazioni ridotte; dove matchMedia non esiste vale false. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Esegue una Web Animation, oppure niente quando il telefono chiede animazioni ridotte: ogni cambiamento è allora istantaneo.
 * Restituisce null anche senza elemento o dove animate() non esiste.
 */
export function play(el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (!el || reducedMotion() || typeof el.animate !== 'function') return null
  return el.animate(keyframes, options)
}
