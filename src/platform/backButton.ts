/**
 * Il tasto Indietro, su Android e nel browser: chiude il livello in cima (menù, pannello, dialog, schermata).
 * Lo usano App.vue (onBack) e ui/layers.ts, che chiama pushBackEntry e popBackEntries quando apre e chiude un livello.
 */
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

/**
 * "Indietro" chiude il livello in cima. Su Android è il tasto Indietro di sistema; quando non resta niente da chiudere
 * l'app va in secondo piano. Nel browser sono Esc e l'Indietro del browser: ogni livello aperto ha una sua voce
 * nella cronologia (pushBackEntry), così l'Indietro del browser arriva al nostro popstate invece di lasciare la pagina.
 */
let handlers: Array<() => boolean> = []
// Gli ascoltatori si collegano una volta sola, al primo onBack.
let webListening = false
let androidListening = false
/** Eventi popstate causati dal nostro history.go(), che non devono chiudere nient'altro. */
let ownPops = 0
/** Vero mentre un gestore risponde all'Indietro del browser, che ha già tolto una voce dalla cronologia. */
let browserBackEntryGone = false

/** Vero nell'app Android (Capacitor), falso nel browser. */
const native = () => Capacitor.isNativePlatform()

/** Chiede prima al gestore più recente; true quando uno di loro ha chiuso qualcosa. */
function runHandlers(): boolean {
  return [...handlers].reverse().some(h => h())
}

/** Collega Indietro ai gestori: su Android il tasto di sistema, nel browser Esc e popstate. */
function listen(): void {
  if (native()) {
    if (androidListening) return
    androidListening = true
    void App.addListener('backButton', () => {
      if (!runHandlers()) void App.minimizeApp()
    })
    return
  }
  if (webListening) return
  webListening = true
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && runHandlers()) e.preventDefault()
  })
  addEventListener('popstate', () => {
    if (ownPops > 0) {
      ownPops--
      return
    }
    browserBackEntryGone = true
    try {
      runHandlers()
    } finally {
      browserBackEntryGone = false
    }
  })
}

/** Chiama `handler` a ogni Indietro; `handler` restituisce true se ha chiuso qualcosa. Restituisce la funzione che lo toglie. */
export function onBack(handler: () => boolean): () => void {
  listen()
  handlers.push(handler)
  return () => {
    handlers = handlers.filter(h => h !== handler)
  }
}

/** Si è aperto un livello: nel browser riceve una sua voce nella cronologia. */
export function pushBackEntry(): void {
  if (native()) return
  history.pushState({ sessiontrackerLayer: true }, '')
}

/** Si sono chiusi `n` livelli: nel browser se ne vanno anche le loro voci nella cronologia, meno quella già tolta dall'Indietro del browser. */
export function popBackEntries(n: number): void {
  if (native()) return
  const steps = browserBackEntryGone ? n - 1 : n
  browserBackEntryGone = false
  if (steps <= 0) return
  ownPops++
  history.go(-steps)
}
