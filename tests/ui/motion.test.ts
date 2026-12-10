import { play } from '../../src/ui/motion'

afterEach(() => vi.unstubAllGlobals())

test('le animazioni partono, tranne con "riduci animazioni"', () => {
  const el = document.createElement('div')
  const animate = vi.fn(() => ({}) as Animation)
  el.animate = animate
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  expect(play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })).not.toBeNull()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }))
  expect(play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })).toBeNull()
  expect(animate).toHaveBeenCalledOnce()
})
