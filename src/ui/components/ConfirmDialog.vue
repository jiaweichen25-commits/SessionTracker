<script setup lang="ts">
import { nextTick, onMounted, shallowRef, useId, useTemplateRef } from 'vue'

/** An M3 dialog asking to confirm an action that cannot be taken back (or replaces data). */
const { text, confirmLabel, open } = defineProps<{ text: string; confirmLabel: string; open: boolean }>()
const emit = defineEmits<{ answer: [ok: boolean] }>()

const textId = useId()
const dialog = useTemplateRef<HTMLElement>('dialog')
/** False on the first frame, so the dialog animates in from its closed state. */
const shown = shallowRef(false)

onMounted(async () => {
  void dialog.value?.offsetWidth
  shown.value = true
  await nextTick()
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
      <button class="btn text" @click="emit('answer', false)">Annulla</button>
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
