/**
 * Controlla il tasto Indietro (src/platform/backButton.ts), che chiude sempre il livello più in alto.
 * Sul web sono Escape e l'Indietro del browser, con una voce nella cronologia per ogni livello aperto.
 * Su Android è il tasto di sistema: quando non resta niente da chiudere, l'app va in secondo piano.
 */
import { App } from '@capacitor/app'
import { onBack, popBackEntries, pushBackEntry } from '../../src/platform/backButton'

// Stato condiviso con i finti moduli qui sotto: se fingere di essere su Android, e il gestore che l'app dà ad Android per il tasto Indietro.
// vi.hoisted serve perché Vitest sposta i vi.mock in cima al file, prima di ogni altra riga.
const env = vi.hoisted(() => ({ native: false, androidBack: undefined as undefined | (() => void) }))
// Capacitor finto: se siamo su Android lo decide env.native
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }))
// plugin App finto: addListener tiene da parte il gestore di Indietro in env.androidBack; minimizeApp non fa nulla, ma le sue chiamate si possono contare
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_event: string, listener: () => void) => {
      env.androidBack = listener
      return { remove: async () => {} }
    }),
    minimizeApp: vi.fn(async () => {}),
  },
}))

// fanno quello che farebbe l'utente: premere Escape, o l'Indietro del browser (che manda l'evento popstate)
const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
const browserBack = () => window.dispatchEvent(new PopStateEvent('popstate'))
// la funzione che toglie il gestore registrato nel test; afterEach la chiama sempre
let off: () => void = () => {}

// dopo ogni test: via il gestore, di nuovo sul web, spie annullate e conteggio di minimizeApp azzerato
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
    // tolto il gestore, né Escape né Indietro lo chiamano più
    off()
    escape()
    browserBack()
    expect(handler).toHaveBeenCalledTimes(2)
  })

  test('chiudere un livello dall\'app toglie la sua voce dalla cronologia senza chiudere altro', () => {
    // history.go finto: invece di cambiare pagina, manda subito il popstate che manderebbe il browser
    const go = vi.spyOn(history, 'go').mockImplementation(() => browserBack())
    const push = vi.spyOn(history, 'pushState')
    const handler = vi.fn(() => true)
    off = onBack(handler)
    // due livelli aperti: due voci nella cronologia
    pushBackEntry()
    pushBackEntry()
    expect(push).toHaveBeenCalledTimes(2)
    // l'app li chiude da sola: si torna indietro di 2 voci, e quel popstate non deve chiudere altri livelli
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
    // Indietro nel browser: la voce è già sparita, quindi il gestore non deve chiamare history.go
    browserBack()
    expect(handler).toHaveBeenCalledOnce()
    expect(go).not.toHaveBeenCalled()
  })
})

describe('Android', () => {
  test('Indietro chiude un livello alla volta, poi riduce a icona l\'app', () => {
    env.native = true
    // due livelli aperti: il gestore ne chiude uno a ogni Indietro, poi risponde false (niente da chiudere)
    let open = 2
    off = onBack(() => (open > 0 ? (open--, true) : false))
    expect(App.addListener).toHaveBeenCalledWith('backButton', expect.any(Function))
    // chiamare env.androidBack è come premere Indietro sul telefono
    env.androidBack!()
    env.androidBack!()
    expect(open).toBe(0)
    expect(App.minimizeApp).not.toHaveBeenCalled()
    env.androidBack!()
    expect(App.minimizeApp).toHaveBeenCalledOnce()
  })

  test('nessuna voce nella cronologia del browser', () => {
    env.native = true
    // su Android Indietro è il tasto di sistema: la cronologia del browser non si tocca
    const push = vi.spyOn(history, 'pushState')
    const go = vi.spyOn(history, 'go')
    pushBackEntry()
    popBackEntries(1)
    expect(push).not.toHaveBeenCalled()
    expect(go).not.toHaveBeenCalled()
  })
})
