import { readonly, shallowRef, watch } from 'vue'
import { useLayers } from './layers'

interface Question {
  id: number
  text: string
  confirmLabel: string
  resolve: (ok: boolean) => void
}

const layers = useLayers()
const question = shallowRef<Question | null>(null)
let nextId = 1

/* Back, or a tap on the scrim, closes the dialog: that answers "no". */
watch(
  () => layers.isOpen('dialog'),
  open => {
    const q = question.value
    if (open || !q) return
    question.value = null
    q.resolve(false)
  },
)

/** A confirmation dialog on the 'dialog' layer: `await ask(text, 'Elimina')` is true only when the user confirms. */
export function useConfirm() {
  return {
    question: readonly(question),
    ask(text: string, confirmLabel: string): Promise<boolean> {
      question.value?.resolve(false)
      return new Promise(resolve => {
        question.value = { id: nextId++, text, confirmLabel, resolve }
        layers.open('dialog')
      })
    },
    answer(ok: boolean): void {
      const q = question.value
      if (!q) return
      question.value = null
      q.resolve(ok)
      if (layers.stack.value.at(-1) === 'dialog') layers.close()
    },
  }
}
