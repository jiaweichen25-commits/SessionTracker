/**
 * Il tema chiaro o scuro (src/ui/theme.ts) e il suo pulsante nella barra della Giornata.
 * Al primo avvio il tema segue il telefono; il pulsante (luna per il tema scuro, cerchio pieno per tornare al chiaro)
 * lo cambia e la scelta resta salvata, anche se il telefono cambia tema.
 * Ogni test ricarica il modulo (vi.resetModules), perché il tema è uno stato unico per tutta l'app.
 */
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { setSystemBarsTheme } from '../../src/platform/systemBars'

enableAutoUnmount(afterEach)

// Le barre di sistema di Android (platform/systemBars.ts): qui conta solo con che tema vengono avvisate.
vi.mock('../../src/platform/systemBars', () => ({ setSystemBarsTheme: vi.fn() }))

/** Un finto prefers-color-scheme: `dark` dice se il telefono è in tema scuro; `change` simula il cambio. */
function fakePhone(dark: boolean) {
  const listeners: Array<(e: { matches: boolean }) => void> = []
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' ? dark : false,
    addEventListener: (_: string, l: (e: { matches: boolean }) => void) => listeners.push(l),
  }))
  return { change: (matches: boolean) => listeners.forEach(l => l({ matches })) }
}

/** Il modulo del tema caricato da zero, già collegato alla pagina come fa main.ts. */
async function loadTheme() {
  const theme = await import('../../src/ui/theme')
  theme.startTheme()
  return theme
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('al primo avvio segue il telefono, anche quando cambia', async () => {
  const phone = fakePhone(true)
  await loadTheme()
  expect(document.documentElement.dataset.theme).toBe('dark')
  phone.change(false)
  await vi.waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
})

test('il pulsante: luna per il tema scuro, cerchio pieno per tornare al chiaro; la scelta resta salvata', async () => {
  const phone = fakePhone(false)
  await loadTheme()
  const { default: ThemeButton } = await import('../../src/ui/components/ThemeButton.vue')
  const button = mount(ThemeButton)
  expect(button.attributes('aria-label')).toBe('Passa al tema scuro')
  expect(button.get('.ms').text()).toBe('dark_mode')
  await button.trigger('click')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('sessiontracker.theme')).toBe('dark')
  expect(button.attributes('aria-label')).toBe('Passa al tema chiaro')
  expect(button.get('.ms').text()).toBe('circle')
  expect(button.get('.ms').classes()).toContain('fill')
  // il telefono passa al chiaro: la scelta fatta con il pulsante vince
  phone.change(false)
  await button.vm.$nextTick()
  expect(document.documentElement.dataset.theme).toBe('dark')
})

test('una scelta salvata vale anche al riavvio, qualunque sia il tema del telefono', async () => {
  localStorage.setItem('sessiontracker.theme', 'light')
  fakePhone(true)
  await loadTheme()
  expect(document.documentElement.dataset.theme).toBe('light')
})

test('le barre di sistema di Android seguono il tema dell\'app, anche quando lo cambia il pulsante', async () => {
  fakePhone(true)
  const { useTheme } = await loadTheme()
  expect(setSystemBarsTheme).toHaveBeenLastCalledWith('dark')
  useTheme().toggle()
  await vi.waitFor(() => expect(setSystemBarsTheme).toHaveBeenLastCalledWith('light'))
})

test('il pulsante sta nella barra della Giornata', async () => {
  fakePhone(false)
  await loadTheme()
  const { mountApp } = await import('./helpers')
  const { wrapper } = await mountApp()
  expect(wrapper.find('section[aria-label="Giornata"] .topbar [aria-label="Passa al tema scuro"]').exists()).toBe(true)
})
