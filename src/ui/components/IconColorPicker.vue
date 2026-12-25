<!--
  La sezione «Icona dell'app» delle Impostazioni: sei anteprime dell'icona, una per colore pastello. Un tocco cambia subito
  l'icona nella schermata Home, e Android chiude la schermata dell'app (provato sul Pixel): lo dice la nota. Nel browser, dove l'icona non c'è, la sezione non compare.
-->
<script setup lang="ts">
import { onMounted, shallowRef, useId } from 'vue'
import { APP_ICON_COLORS, type AppIconColor, appIconColor, setAppIconColor } from '../../platform/appIcon'
import { APP_LOGO_LINES, APP_LOGO_SIGNS } from '../appLogo'
import { useSnackbar } from '../snackbar'

const snackbar = useSnackbar()
const name = useId()
const labelId = useId()
/** Il colore acceso; null finché Android non risponde, e nel browser. */
const color = shallowRef<AppIconColor | null>(null)
/** Vero mentre Android cambia l'icona: un tocco alla volta. */
const busy = shallowRef(false)

onMounted(async () => {
  color.value = await appIconColor()
})

/** Cambia l'icona; se Android non ci riesce rimette la scelta di prima. */
async function choose(next: AppIconColor): Promise<void> {
  const before = color.value
  color.value = next
  busy.value = true
  const ok = await setAppIconColor(next)
  busy.value = false
  if (ok) return
  color.value = before
  snackbar.show('Icona non cambiata: riprova.')
}
</script>

<template>
  <template v-if="color">
    <h2 :id="labelId" class="subhead">Icona dell'app</h2>
    <p class="set-note">Quando cambi colore l'app si chiude, e nella schermata Home trovi l'icona nuova.</p>
    <div class="icons" role="radiogroup" :aria-labelledby="labelId">
      <label v-for="c in APP_ICON_COLORS" :key="c.id" class="icon">
        <input type="radio" :name="name" :value="c.id" :checked="color === c.id" :disabled="busy" @change="choose(c.id)" />
        <!-- viewBox 72: la parte dell'icona che il launcher mostra, dentro la griglia 108 -->
        <svg viewBox="18 18 72 72" aria-hidden="true">
          <rect x="18" y="18" width="72" height="72" :fill="c.hex" />
          <path v-for="s in APP_LOGO_SIGNS" :key="s.color" :d="s.path" :transform="s.transform" :fill="s.color" :stroke="s.color" stroke-width="1.6" stroke-linejoin="round" />
          <path :d="APP_LOGO_LINES" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" />
        </svg>
        <span>{{ c.label }}</span>
      </label>
    </div>
  </template>
</template>

<style scoped>
.icons{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;max-width:420px;padding:4px 12px 12px}
.icon{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 0;font:500 12px/16px Roboto;color:var(--on-surface-variant);cursor:pointer}
/* Il pulsante radio vero copre tutto ed è trasparente: si tocca e si raggiunge da tastiera come gli altri */
.icon input{appearance:none;-webkit-appearance:none;position:absolute;inset:0;margin:0;cursor:pointer}
.icon input:focus-visible{outline:none}
.icon svg{width:44px;height:44px;border-radius:50%;outline:3px solid transparent;outline-offset:2px;transition:outline-color .15s}
.icon input:checked~svg{outline-color:var(--primary)}
.icon input:checked~span{color:var(--on-surface)}
.icon input:focus-visible~span{text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px}
</style>
