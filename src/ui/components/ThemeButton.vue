<!--
  Il pulsante del tema nella barra della Giornata, a destra del titolo.
  Mostra dove porta: la luna passa al tema scuro, il cerchio pieno torna al tema chiaro. Lo stato vive in ui/theme.ts.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useTheme } from '../theme'

/** Nessuna prop né evento: legge e cambia il tema condiviso dell'app. */
const { theme, toggle } = useTheme()

const dark = computed(() => theme.value === 'dark')
const icon = computed(() => (dark.value ? 'circle' : 'dark_mode'))
const label = computed(() => (dark.value ? 'Passa al tema chiaro' : 'Passa al tema scuro'))
</script>

<template>
  <button class="icon-btn" :aria-label="label" @click="toggle">
    <span class="ms" :class="{ fill: dark }" aria-hidden="true">{{ icon }}</span>
  </button>
</template>
