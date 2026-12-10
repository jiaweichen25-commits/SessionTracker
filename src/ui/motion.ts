/** Easing curves from DESIGN.md. */
export const EMPHASIZED = 'cubic-bezier(.05,.7,.1,1)'
export const STANDARD = 'cubic-bezier(.2,0,0,1)'
export const ACCELERATE = 'cubic-bezier(.3,0,.8,.15)'

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Plays a Web Animation, or nothing when the phone asks for reduced motion: every change is then instant. */
export function play(el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (!el || reducedMotion() || typeof el.animate !== 'function') return null
  return el.animate(keyframes, options)
}
