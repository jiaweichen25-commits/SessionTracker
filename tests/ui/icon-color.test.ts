/**
 * La scelta del colore dell'icona dell'app nelle Impostazioni (src/ui/components/IconColorPicker.vue): sei colori pastello,
 * uno scelto alla volta. Il plugin è finto; nel browser (nessun colore) la sezione non c'è.
 */
import { flushPromises, mount } from '@vue/test-utils'
import IconColorPicker from '../../src/ui/components/IconColorPicker.vue'
import { useSnackbar } from '../../src/ui/snackbar'

const icon = vi.hoisted(() => ({ appIconColor: vi.fn(), setAppIconColor: vi.fn() }))
vi.mock('../../src/platform/appIcon', async original => ({ ...(await original<object>()), ...icon }))

beforeEach(() => {
  icon.appIconColor.mockResolvedValue('menta')
  icon.setAppIconColor.mockResolvedValue(true)
})
afterEach(() => {
  useSnackbar().hide()
  vi.clearAllMocks()
})

/** Il componente montato, con il colore già letto. */
async function picker() {
  const w = mount(IconColorPicker)
  await flushPromises()
  return w
}
type Picker = Awaited<ReturnType<typeof picker>>
const checked = (w: Picker) => w.findAll('input').filter(i => (i.element as HTMLInputElement).checked).map(i => i.attributes('value'))

test('sei pastelli con il loro nome, e quello di adesso già scelto', async () => {
  const w = await picker()
  expect(w.findAll('label').map(l => l.text())).toEqual(['Lilla', 'Rosa', 'Pesca', 'Giallo', 'Menta', 'Cielo'])
  expect(checked(w)).toEqual(['menta'])
})

test('un tocco cambia l\'icona', async () => {
  const w = await picker()
  await w.get('input[value=lilla]').setValue(true)
  await flushPromises()
  expect(icon.setAppIconColor).toHaveBeenCalledWith('lilla')
  expect(checked(w)).toEqual(['lilla'])
})

test('se Android non la cambia, torna la scelta di prima e lo dice', async () => {
  icon.setAppIconColor.mockResolvedValue(false)
  const w = await picker()
  await w.get('input[value=lilla]').setValue(true)
  await flushPromises()
  expect(checked(w)).toEqual(['menta'])
  expect(useSnackbar().state.text).toBe('Icona non cambiata: riprova.')
})

test('nel browser la sezione non c\'è', async () => {
  icon.appIconColor.mockResolvedValue(null)
  expect((await picker()).find('h2').exists()).toBe(false)
})
