/**
 * Il dialog di conferma, uno solo per tutta l'app: chiede un sì o un no prima di un'azione che non si può annullare.
 * Lo usano CategorySheet, TrashScreen, SettingsScreen e TaskSheet (il dialog di «Non disturbare») con `ask()`; App.vue mostra la domanda con ConfirmDialog
 * e passa la risposta ad `answer()`.
 */

import { readonly, shallowRef, watch } from 'vue'
import { useLayers } from './layers'

/** Una domanda in attesa. `id` cambia a ogni domanda, così App.vue rimonta il dialog; `resolve` dà la risposta a chi ha chiesto. */
interface Question {
  id: number
  text: string
  confirmLabel: string
  cancelLabel: string
  resolve: (ok: boolean) => void
}

/* Stato a livello di modulo, condiviso da tutta l'app: c'è al massimo una domanda alla volta. */
const layers = useLayers()
const question = shallowRef<Question | null>(null)
let nextId = 1

/* Indietro chiude il dialog senza risposta: vale come «no». (Il tocco sullo scrim risponde «no» già da ConfirmDialog.) */
watch(
  () => layers.isOpen('dialog'),
  open => {
    const q = question.value
    if (open || !q) return
    question.value = null
    q.resolve(false)
  },
)

/** Un dialog di conferma sul livello 'dialog': `await ask(text, 'Elimina')` vale true solo se l'utente conferma. */
export function useConfirm() {
  return {
    /** La domanda da mostrare, o null: la legge App.vue. */
    question: readonly(question),
    /** `cancelLabel` è il pulsante del «no»: di base «Annulla», «Non ora» per un invito che si può rimandare. */
    ask(text: string, confirmLabel: string, cancelLabel = 'Annulla'): Promise<boolean> {
      // Una domanda nuova chiude con «no» quella rimasta in sospeso.
      question.value?.resolve(false)
      return new Promise(resolve => {
        question.value = { id: nextId++, text, confirmLabel, cancelLabel, resolve }
        layers.open('dialog')
      })
    },
    /** La risposta dal dialog: true conferma, false annulla. */
    answer(ok: boolean): void {
      const q = question.value
      if (!q) return
      question.value = null
      q.resolve(ok)
      // Chiude il livello solo se in cima c'è davvero il dialog, per non chiudere altro.
      if (layers.stack.value.at(-1) === 'dialog') layers.close()
    },
  }
}
