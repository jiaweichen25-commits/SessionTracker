<!--
  Il dialog di conferma (Material 3), sopra uno scrim: la domanda, "Annulla" (o un altro «no») e il pulsante dell'azione.
  Lo monta App.vue quando useConfirm().ask() fa una domanda; la risposta torna a confirm.ts.
  Lo scrim usa la classe dp-scrim, nata per il selettore di data, perché deve stare sopra il pannello.
-->
<script setup lang="ts">
import { nextTick, onMounted, shallowRef, useId, useTemplateRef } from 'vue'

/**
 * Un dialog M3 che chiede di confermare un'azione che non si può annullare (o che sostituisce i dati).
 * `text`: la domanda; `confirmLabel`: il testo del pulsante che conferma (es. "Elimina"); `cancelLabel`: quello del «no»
 * (di base "Annulla"); `open`: livello 'dialog' aperto.
 * Emette `answer`: true se si conferma, false con il pulsante del «no» o con un tocco sullo scrim.
 */
const { text, confirmLabel, cancelLabel = 'Annulla', open } = defineProps<{ text: string; confirmLabel: string; cancelLabel?: string; open: boolean }>()
const emit = defineEmits<{ answer: [ok: boolean] }>()

const textId = useId()
const dialog = useTemplateRef<HTMLElement>('dialog')
/** Falso al primo frame, così il dialog entra animato dal suo stato chiuso. */
const shown = shallowRef(false)

onMounted(async () => {
  // Leggere una misura fissa lo stato chiuso prima che parta l'animazione di entrata.
  void dialog.value?.offsetWidth
  shown.value = true
  await nextTick()
  // Il fuoco va al dialog, così tastiera e screen reader partono da lì.
  dialog.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="scrim dp-scrim" :class="{ show: open }" @click="emit('answer', false)"></div>
  <section
    ref="dialog"
    class="dialog"
    :class="{ open: shown && open }"
    role="alertdialog"
    aria-modal="true"
    :aria-describedby="textId"
    tabindex="-1"
    :inert="!open"
  >
    <p :id="textId" class="dialog-text">{{ text }}</p>
    <div class="dialog-foot">
      <button class="btn text" @click="emit('answer', false)">{{ cancelLabel }}</button>
      <button class="btn text" @click="emit('answer', true)">{{ confirmLabel }}</button>
    </div>
  </section>
</template>

<style scoped>
.dialog{position:absolute;left:50%;top:50%;z-index:31;width:312px;max-width:calc(100% - 48px);padding:24px 24px 12px;background:var(--surface-c-high);border-radius:28px;transform:translate(-50%,-50%) scale(.92);opacity:0;visibility:hidden;transition:transform .2s var(--ease-std),opacity .15s,visibility 0s linear .2s}
.dialog.open{transform:translate(-50%,-50%);opacity:1;visibility:visible;transition:transform .3s var(--ease-emph),opacity .2s,visibility 0s}
.dialog:focus{outline:none}
.dialog-text{margin:0 0 20px;font:400 14px/20px Roboto;color:var(--on-surface-variant)}
.dialog-foot{display:flex;justify-content:flex-end;gap:8px}
</style>
