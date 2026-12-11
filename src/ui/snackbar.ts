/**
 * La snackbar: un messaggio breve in basso dopo un'azione, spesso con "Annulla".
 * La chiamano schermate e pannelli con `show()`; la disegna Snackbar.vue, e App.vue alza il FAB mentre è visibile.
 */

import { reactive, readonly } from 'vue'
import type { Undo } from '../core/model'

const VISIBLE_MS = 4500

/** Stato condiviso da tutta l'app: c'è una sola snackbar alla volta. */
const state = reactive({ visible: false, text: '', undo: null as Undo | null })
let timer: ReturnType<typeof setTimeout> | undefined

function hide(): void {
  clearTimeout(timer)
  state.visible = false
}

/** Mostra `text` per 4,5 s; con `undo`, un pulsante "Annulla" lo esegue. Un messaggio nuovo sostituisce quello attuale (e il suo Annulla). */
function show(text: string, undo?: Undo): void {
  clearTimeout(timer)
  state.text = text
  state.undo = undo ?? null
  state.visible = true
  timer = setTimeout(hide, VISIBLE_MS)
}

/** Il tocco su "Annulla": nasconde la snackbar e annulla l'azione; un errore finisce solo nella console. */
async function runUndo(): Promise<void> {
  const undo = state.undo
  hide()
  try {
    await undo?.()
  } catch (err) {
    console.error(err)
  }
}

/** `show` e `hide` per chi manda messaggi; `state` e `runUndo` per Snackbar.vue. */
export function useSnackbar() {
  return { state: readonly(state), show, hide, runUndo }
}
