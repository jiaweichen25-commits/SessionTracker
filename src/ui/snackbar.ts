import { reactive, readonly } from 'vue'
import type { Undo } from '../core/model'

const VISIBLE_MS = 4500

const state = reactive({ visible: false, text: '', undo: null as Undo | null })
let timer: ReturnType<typeof setTimeout> | undefined

function hide(): void {
  clearTimeout(timer)
  state.visible = false
}

/** Shows `text` for 4.5 s; with `undo`, an "Annulla" button runs it. A new message replaces the current one. */
function show(text: string, undo?: Undo): void {
  clearTimeout(timer)
  state.text = text
  state.undo = undo ?? null
  state.visible = true
  timer = setTimeout(hide, VISIBLE_MS)
}

async function runUndo(): Promise<void> {
  const undo = state.undo
  hide()
  try {
    await undo?.()
  } catch (err) {
    console.error(err)
  }
}

export function useSnackbar() {
  return { state: readonly(state), show, hide, runUndo }
}
