/**
 * Animazioni (src/ui/motion.ts): play fa partire un'animazione, ma non fa nulla se il telefono chiede di ridurle.
 * Viene dai vincoli globali del piano: con "riduci animazioni" i cambi sono istantanei.
 */

import { play } from '../../src/ui/motion'

// Dopo il test rimette il matchMedia vero.
afterEach(() => vi.unstubAllGlobals())

test('le animazioni partono, tranne con "riduci animazioni"', () => {
  const el = document.createElement('div')
  // animate finto, per contare quante animazioni partono.
  const animate = vi.fn(() => ({}) as Animation)
  el.animate = animate
  // matchMedia finto: nessuna preferenza, quindi l'animazione parte.
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  expect(play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })).not.toBeNull()
  // Ora il telefono chiede di ridurre le animazioni: play non fa nulla e restituisce null.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }))
  expect(play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })).toBeNull()
  expect(animate).toHaveBeenCalledOnce()
})
