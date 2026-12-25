<!--
  L'interruttore «Riservata» dei pannelli, uguale per le note, i PDF, le immagini e gli audio.
  Si accende solo se il telefono ha un blocco schermo, perché impronta o PIN servono ad aprire; altrimenti sotto compare il motivo.
-->
<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import { lockAvailable } from '../../platform/deviceLock'

/** `noLockText`: il motivo, senza blocco schermo; `verify`: una cosa nuova che parte già riservata, da controllare appena si apre il pannello. */
const { noLockText, verify = false } = defineProps<{ noLockText: string; verify?: boolean }>()
/** Acceso o spento. */
const reserved = defineModel<boolean>({ required: true })
/** Vero dopo un tentativo di accenderlo su un telefono senza blocco schermo. */
const noLock = shallowRef(false)

/** Accende, se si può; altrimenti spegne e dice perché. */
async function turnOn(): Promise<void> {
  noLock.value = !(await lockAvailable())
  reserved.value = !noLock.value
}

// Come accenderlo a mano: senza blocco schermo non si può.
onMounted(() => {
  if (verify && reserved.value) void turnOn()
})

/** Spegnere si può sempre. */
function toggle(): void {
  if (reserved.value) reserved.value = false
  else void turnOn()
}
</script>

<template>
  <button class="switch-row" role="switch" :aria-checked="reserved" @click="toggle">
    Riservata<span class="switch" aria-hidden="true"><span class="thumb"></span></span>
  </button>
  <p v-if="noLock" class="field-help switch-help">{{ noLockText }}</p>
</template>
