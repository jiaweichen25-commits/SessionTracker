/**
 * Il colore dello sfondo dell'icona dell'app (src/platform/appIcon.ts): su Android ogni colore è una voce del manifest,
 * e il plugin Java AppIcon accende quella scelta. Nel browser l'icona non esiste.
 * Gli ultimi test confrontano l'elenco dei colori con i file di Android: se uno dei due cambia da solo, si accorgono.
 */
import { readFileSync } from 'node:fs'
import { APP_ICON_COLORS, appIconColor, setAppIconColor } from '../../src/platform/appIcon'
import { APP_LOGO_SIGNS } from '../../src/ui/appLogo'

// Se fingere di essere su Android, e il plugin finto; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => ({ native: false, get: vi.fn(), set: vi.fn() }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => ({ get: env.get, set: env.set }),
}))

beforeEach(() => {
  env.native = true
  env.get.mockResolvedValue({ color: 'rosa' })
  env.set.mockResolvedValue(undefined)
})
afterEach(() => vi.clearAllMocks())

test('legge il colore acceso e accende quello scelto', async () => {
  await expect(appIconColor()).resolves.toBe('rosa')
  await expect(setAppIconColor('cielo')).resolves.toBe(true)
  expect(env.set).toHaveBeenCalledWith({ color: 'cielo' })
})

test('nel browser non c\'è icona da cambiare', async () => {
  env.native = false
  await expect(appIconColor()).resolves.toBeNull()
  await expect(setAppIconColor('cielo')).resolves.toBe(false)
  expect(env.get).not.toHaveBeenCalled()
  expect(env.set).not.toHaveBeenCalled()
})

test('se il plugin non risponde lo dice, senza fermare l\'app', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  env.get.mockRejectedValue(new Error('no'))
  env.set.mockRejectedValue(new Error('no'))
  await expect(appIconColor()).resolves.toBeNull()
  await expect(setAppIconColor('menta')).resolves.toBe(false)
  expect(error).toHaveBeenCalledTimes(2)
  error.mockRestore()
})

const main = 'android/app/src/main/'
const read = (path: string) => readFileSync(main + path, 'utf8')

test('ogni colore ha la sua icona e la sua voce nel manifest, e solo il menta è acceso all\'installazione', () => {
  const manifest = read('AndroidManifest.xml')
  const aliases = [...manifest.matchAll(/<activity-alias[\s\S]*?<\/activity-alias>/g)].map(m => m[0])
  expect(aliases).toHaveLength(APP_ICON_COLORS.length)
  const colors = read('res/values/ic_launcher_background.xml')
  for (const { id, hex } of APP_ICON_COLORS) {
    const alias = aliases.find(a => a.includes(`android:icon="@mipmap/ic_launcher_${id}"`))
    expect(alias, id).toBeDefined()
    expect(alias).toContain('android:targetActivity=".MainActivity"')
    expect(alias).toContain('android.intent.category.LAUNCHER')
    expect(alias).toContain(`android:enabled="${id === 'menta'}"`)
    expect(colors).toContain(`<color name="ic_launcher_${id}">${hex}</color>`)
    expect(read(`res/mipmap-anydpi-v26/ic_launcher_${id}.xml`)).toContain(`@color/ic_launcher_${id}"`)
  }
  // MainActivity non ha più una voce sua: altrimenti le icone sarebbero due.
  expect(manifest.match(/category\.LAUNCHER/g)).toHaveLength(APP_ICON_COLORS.length)
})

test('l\'anteprima nelle Impostazioni usa lo stesso disegno dell\'icona vera', () => {
  const foreground = read('res/drawable/ic_launcher_foreground.xml')
  for (const s of APP_LOGO_SIGNS) {
    expect(foreground).toContain(`android:pathData="${s.path}"`)
    expect(foreground).toContain(`android:fillColor="${s.color}"`)
  }
})
