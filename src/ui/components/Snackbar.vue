<script setup lang="ts">
import { useSnackbar } from '../snackbar'

const { state, runUndo } = useSnackbar()
</script>

<template>
  <div class="snackbar" :class="{ show: state.visible }" role="status" aria-live="polite">
    <span>{{ state.text }}</span>
    <button v-if="state.undo" class="snack-action" @click="runUndo">Annulla</button>
  </div>
</template>
