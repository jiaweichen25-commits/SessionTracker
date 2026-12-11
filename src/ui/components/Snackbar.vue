<!--
  La snackbar in basso: il messaggio dell'ultima azione e, se si può annullare, il pulsante "Annulla".
  La monta App.vue una volta sola; il contenuto arriva da snackbar.ts. Con role="status" lo screen reader legge il messaggio.
-->
<script setup lang="ts">
import { useSnackbar } from '../snackbar'

/** Nessuna prop: legge lo stato condiviso di snackbar.ts; "Annulla" esegue l'annullamento dell'ultima azione. */
const { state, runUndo } = useSnackbar()
</script>

<template>
  <div class="snackbar" :class="{ show: state.visible }" role="status" aria-live="polite">
    <span>{{ state.text }}</span>
    <button v-if="state.undo" class="snack-action" @click="runUndo">Annulla</button>
  </div>
</template>
