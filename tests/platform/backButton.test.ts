import { App } from '@capacitor/app'
import { onBack, popBackEntries, pushBackEntry } from '../../src/platform/backButton'

const env = vi.hoisted(() => ({ native: false, androidBack: undefined as undefined | (() => void) }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_event: string, listener: () => void) => {
      env.androidBack = listener
      return { remove: async () => {} }
    }),
    minimizeApp: vi.fn(async () => {}),
  },
}))

const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
const browserBack = () => window.dispatchEvent(new PopStateEvent('popstate'))
let off: () => void = () => {}

afterEach(() => {
  off()
  env.native = false
  vi.restoreAllMocks()
  vi.mocked(App.minimizeApp).mockClear()
})

describe('web', () => {
  test('Escape e l\'Indietro del browser chiamano il gestore, finché è registrato', () => {
    const handler = vi.fn(() => true)
    off = onBack(handler)
    escape()
    browserBack()
    expect(handler).toHaveBeenCalledTimes(2)
    off()
    escape()
    browserBack()
    expect(handler).toHaveBeenCalledTimes(2)
  })

  test('chiudere un livello dall\'app toglie la sua voce dalla cronologia senza chiudere altro', () => {
    const go = vi.spyOn(history, 'go').mockImplementation(() => browserBack())
    const push = vi.spyOn(history, 'pushState')
    const handler = vi.fn(() => true)
    off = onBack(handler)
    pushBackEntry()
    pushBackEntry()
    expect(push).toHaveBeenCalledTimes(2)
    popBackEntries(2)
    expect(go).toHaveBeenCalledWith(-2)
    expect(handler).not.toHaveBeenCalled()
  })

  test('con l\'Indietro del browser la voce è già tolta: il gestore non torna indietro una seconda volta', () => {
    const go = vi.spyOn(history, 'go').mockImplementation(() => browserBack())
    const handler = vi.fn(() => {
      popBackEntries(1) // come fa la chiusura di un livello
      return true
    })
    off = onBack(handler)
    pushBackEntry()
    browserBack()
    expect(handler).toHaveBeenCalledOnce()
    expect(go).not.toHaveBeenCalled()
  })
})

describe('Android', () => {
  test('Indietro chiude un livello alla volta, poi riduce a icona l\'app', () => {
    env.native = true
    let open = 2
    off = onBack(() => (open > 0 ? (open--, true) : false))
    expect(App.addListener).toHaveBeenCalledWith('backButton', expect.any(Function))
    env.androidBack!()
    env.androidBack!()
    expect(open).toBe(0)
    expect(App.minimizeApp).not.toHaveBeenCalled()
    env.androidBack!()
    expect(App.minimizeApp).toHaveBeenCalledOnce()
  })

  test('nessuna voce nella cronologia del browser', () => {
    env.native = true
    const push = vi.spyOn(history, 'pushState')
    const go = vi.spyOn(history, 'go')
    pushBackEntry()
    popBackEntries(1)
    expect(push).not.toHaveBeenCalled()
    expect(go).not.toHaveBeenCalled()
  })
})
