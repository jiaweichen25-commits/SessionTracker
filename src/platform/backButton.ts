import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

/**
 * "Back" closes the topmost layer. On Android it is the system back button; with nothing left to close the app
 * goes to the background. On the web it is Escape and the browser's Back: each open layer owns one history
 * entry (pushBackEntry), so the browser's Back lands on our popstate instead of leaving the page.
 */
let handlers: Array<() => boolean> = []
let webListening = false
let androidListening = false
/** popstate events caused by our own history.go(), which must not close anything else. */
let ownPops = 0
/** True while a handler runs for the browser's Back, which has already removed one history entry. */
let browserBackEntryGone = false

const native = () => Capacitor.isNativePlatform()

/** Asks the most recent handler first; true when one of them closed something. */
function runHandlers(): boolean {
  return [...handlers].reverse().some(h => h())
}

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

/** Calls `handler` on Back. It returns true when it closed something. Returns the function that removes it. */
export function onBack(handler: () => boolean): () => void {
  listen()
  handlers.push(handler)
  return () => {
    handlers = handlers.filter(h => h !== handler)
  }
}

/** A layer opened: on the web it gets its own history entry. */
export function pushBackEntry(): void {
  if (native()) return
  history.pushState({ sessiontrackerLayer: true }, '')
}

/** `n` layers closed: on the web their history entries go too, minus the one the browser's Back already took. */
export function popBackEntries(n: number): void {
  if (native()) return
  const steps = browserBackEntryGone ? n - 1 : n
  browserBackEntryGone = false
  if (steps <= 0) return
  ownPops++
  history.go(-steps)
}
