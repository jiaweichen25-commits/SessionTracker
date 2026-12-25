/**
 * L'import delle immagini dalla schermata «Immagini» (spec Immagini §7.3–7.5): una sola chiede nome e categoria prima di copiare,
 * più d'una entrano da sole con il nome del file. Anche i casi storti: immagini rifiutate o rovinate, copia fallita,
 * uscita a metà, un'altra cosa aperta mentre l'app prepara l'immagine (Review Focus 1).
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { copyToPrivate, deleteDocuments, listDocumentFiles } from '../../src/platform/documentFiles'
import { ImageRefusedError, openImage, type OpenedImage, pickImages } from '../../src/platform/images'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { LONG_PRESS_MS } from '../../src/ui/useDaySwipe'
import { button, chip, mountApp, openFromMenu, openNew, pressBack, screen, settle, sheet, stack } from './helpers'

/** La cartella privata finta: `presenti` è ciò che c'è davvero, comprese le copie cominciate. */
const env = vi.hoisted(() => ({ presenti: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [...env.presenti]),
  copyToPrivate: vi.fn(async (_f: File, name: string) => {
    env.presenti.push(name)
  }),
  deleteDocuments: vi.fn(async (names: string[]) => {
    env.presenti = env.presenti.filter(f => !names.includes(f))
  }),
}))
vi.mock('../../src/platform/images', () => ({
  ImageRefusedError: class extends Error {},
  pickImages: vi.fn(async () => []),
  openImage: vi.fn(),
}))

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.mocked(openImage).mockImplementation(async () => ({ format: 'png', thumb: THUMB }))
})
afterEach(() => {
  env.presenti = []
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const THUMB = 'data:image/webp;base64,AAAA'
const imagesScreen = (w: VueWrapper) => screen(w, 'Immagini')
const rows = (w: VueWrapper) => imagesScreen(w).findAll('.row')
const names = (w: VueWrapper) => rows(w).map(r => r.get('.headline').text())
const snack = (w: VueWrapper) => w.get('.snackbar').text()
const foto = (name: string) => new File(['12345678'], name)

/** «Immagini» aperta su un database vuoto, con la categoria Networking (scelta nel filtro se `filtro`), e il «+» toccato: il selettore dà `scelte`. */
async function importing(scelte: File[], { filtro = false } = {}) {
  vi.mocked(pickImages).mockResolvedValueOnce(scelte)
  const { wrapper, repo } = await mountApp()
  const net = await repo.addCategory({ name: 'Networking', kind: 'image', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(imagesScreen(wrapper).findAll('.filter .chip')).toHaveLength(3))
  if (filtro) await imagesScreen(wrapper).findAll('.filter .chip')[2].trigger('click')
  await imagesScreen(wrapper).get('.fab').trigger('click')
  return { wrapper, repo, net }
}

/** Il pannello «Nuova immagine» è aperto. */
const panelOpen = async (w: VueWrapper) => {
  await vi.waitFor(() => expect(stack()).toEqual(['images', 'sheet']))
  expect(sheet(w).get('h2').text()).toBe('Nuova immagine')
}

test('scelta un\'immagine si apre il pannello, e niente è ancora copiato', async () => {
  const { wrapper, repo } = await importing([foto('Screenshot_1.png')], { filtro: true })
  await panelOpen(wrapper)
  expect(sheet(wrapper).get('.field-help').text()).toBe('Se lo lasci vuoto resta «Screenshot_1».')
  await vi.waitFor(() => expect(chip(wrapper, 'Networking')?.attributes('aria-pressed')).toBe('true'))
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(await repo.documents('image')).toHaveLength(0)
})

test('con Salva l\'immagine entra con nome e categoria scelti', async () => {
  const { wrapper, repo, net } = await importing([foto('foto.jpg')], { filtro: true })
  await panelOpen(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Networking')).toBeTruthy())
  await sheet(wrapper).get('.field input').setValue('Porte TCP')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(1))
  const [img] = await repo.documents('image')
  expect(img).toMatchObject({ kind: 'image', name: 'Porte TCP', categoryId: net.id, thumb: THUMB, size: 8 })
  expect(img).not.toHaveProperty('lastPage')
  // l'estensione viene dal formato vero (qui PNG), non dal nome del file
  expect(img.fileName).toBe(`${img.id}.png`)
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Immagine importata.'))
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['Porte TCP']))
  expect(rows(wrapper)[0].text()).not.toContain('File mancante')
})

test('con il nome vuoto resta quello del file', async () => {
  const { wrapper, repo } = await importing([foto('Screenshot_1.png')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('image')).map(d => d.name)).toEqual(['Screenshot_1']))
})

test('se il telefono dà un numero al posto del nome, si propone e resta la data dell\'import', async () => {
  const { wrapper, repo } = await importing([foto('1000001781.png')])
  await panelOpen(wrapper)
  expect(sheet(wrapper).get('.field-help').text()).toBe('Se lo lasci vuoto resta «Immagine 9 dic, 10:00».')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('image')).map(d => d.name)).toEqual(['Immagine 9 dic, 10:00']))
})

test('Annulla non copia niente e il «+» funziona ancora', async () => {
  const { wrapper, repo } = await importing([foto('Screenshot_1.png')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Annulla').trigger('click')
  await vi.waitFor(() => expect(stack()).toEqual(['images']))
  await settle(30)
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(await repo.documents('image')).toHaveLength(0)
  await imagesScreen(wrapper).get('.fab').trigger('click')
  expect(pickImages).toHaveBeenCalledTimes(2)
})

test('chiudere il selettore senza scegliere non fa niente', async () => {
  const { wrapper } = await importing([])
  await settle(30)
  expect(openImage).not.toHaveBeenCalled()
  expect(useSnackbar().state.visible).toBe(false)
  await imagesScreen(wrapper).get('.fab').trigger('click')
  expect(pickImages).toHaveBeenCalledTimes(2)
})

test.each([
  ['formato sbagliato', () => new ImageRefusedError('Formato non supportato: servono JPG, PNG, WebP o GIF.'), 'Formato non supportato: servono JPG, PNG, WebP o GIF.'],
  ['troppo grande', () => new ImageRefusedError('Immagine troppo grande.'), 'Immagine troppo grande.'],
  ['rovinata', () => new Error('Immagine illeggibile'), 'Importazione non riuscita.'],
])('%s: lo dice, senza pannello né scheda', async (_, errore, messaggio) => {
  vi.mocked(openImage).mockRejectedValueOnce(errore())
  const { wrapper, repo } = await importing([foto('IMG_0042.heic')])
  await vi.waitFor(() => expect(snack(wrapper)).toContain(messaggio))
  expect(stack()).toEqual(['images'])
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(await repo.documents('image')).toHaveLength(0)
})

test('se la copia fallisce non restano né file né scheda', async () => {
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name) => {
    env.presenti.push(name)
    throw new Error('disco pieno')
  })
  const { wrapper, repo } = await importing([foto('Screenshot_1.png')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(env.presenti).toEqual([])
  expect(await repo.documents('image')).toHaveLength(0)
})

test('aprire Leggere durante la copia di un\'immagine non ne cancella il file', async () => {
  let finisci = () => {}
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name) => {
    env.presenti.push(name)
    await new Promise<void>(r => {
      finisci = r
    })
  })
  const { wrapper, repo } = await importing([foto('Screenshot_1.png')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(copyToPrivate).toHaveBeenCalled())
  await openFromMenu(wrapper, 'Leggere')
  await vi.waitFor(() => expect(listDocumentFiles).toHaveBeenCalledTimes(2))
  await settle(50)
  finisci()
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(1))
  expect(env.presenti).toEqual([(await repo.documents('image'))[0].fileName])
  expect(deleteDocuments).not.toHaveBeenCalled()
})

test('se nel frattempo si è aperto altro, l\'immagine entra senza pannello', async () => {
  // Review Focus 1: una foto grande ci mette un attimo a prepararsi, e intanto si è passati a una task
  let pronta: (i: OpenedImage) => void = () => {}
  vi.mocked(openImage).mockImplementationOnce(() => new Promise(r => {
    pronta = r
  }))
  const { wrapper, repo, net } = await importing([foto('Screenshot_1.png')], { filtro: true })
  await vi.waitFor(() => expect(openImage).toHaveBeenCalled())
  pressBack()
  await nextTick()
  await openNew(wrapper)
  await sheet(wrapper).get('.field input').setValue('Comprare il pane')
  pronta({ format: 'png', thumb: null })
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(1))
  expect((await repo.documents('image'))[0]).toMatchObject({ name: 'Screenshot_1', categoryId: net.id })
  expect(stack()).toEqual(['sheet'])
  expect((sheet(wrapper).get('.field input').element as HTMLInputElement).value).toBe('Comprare il pane')
})

/** Fa partire una copia che si ferma a metà alla `n`-esima immagine; `finisci` la completa. */
function sospesaAlla(n: number) {
  let finisci = () => {}
  const passa = async (_f: File, name: string) => {
    env.presenti.push(name)
  }
  const copia = vi.mocked(copyToPrivate)
  for (let i = 1; i < n; i++) copia.mockImplementationOnce(passa)
  copia.mockImplementationOnce(async (_f, name, onProgress) => {
    env.presenti.push(name)
    onProgress(1, 2)
    await new Promise<void>(r => {
      finisci = r
    })
  })
  return { finisci: () => finisci() }
}
const otto = () => Array.from({ length: 8 }, (_, i) => foto(`${i + 1}.png`))

test('con due o più non si apre nessun pannello, e la prima scelta sta in cima', async () => {
  // l'orologio dei test è fermo: senza `after` le tre schede avrebbero la stessa data e l'ordine sarebbe a caso
  const { wrapper, repo, net } = await importing([foto('a.png'), foto('b.png'), foto('c.png')], { filtro: true })
  await vi.waitFor(() => expect(snack(wrapper)).toContain('3 immagini importate.'))
  expect(stack()).toEqual(['images'])
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['a', 'b', 'c']))
  expect((await repo.documents('image')).map(d => d.categoryId)).toEqual([net.id, net.id, net.id])
  expect(rows(wrapper).some(r => r.text().includes('File mancante'))).toBe(false)
})

test('più immagini con un numero al posto del nome prendono la data, numerate nell\'ordine di scelta', async () => {
  const { wrapper } = await importing([foto('1000001781.png'), foto('1000001780.jpg'), foto('schema.png'), foto('1000001792.png')])
  await vi.waitFor(() => expect(snack(wrapper)).toContain('4 immagini importate.'))
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['Immagine 9 dic, 10:00', 'Immagine 9 dic, 10:00 (2)', 'schema', 'Immagine 9 dic, 10:00 (3)']))
})

test('l\'avanzamento dice «3 di 8»', async () => {
  const copia = sospesaAlla(3)
  const { wrapper, repo } = await importing(otto())
  await vi.waitFor(() => expect(imagesScreen(wrapper).find('.prog').text()).toContain('3 di 8'))
  expect(imagesScreen(wrapper).get('.prog').text()).toBe('Importazione in corso… 3 di 8')
  // due fatte più mezza, su otto
  expect((imagesScreen(wrapper).get('.prog-bar i').element as HTMLElement).style.width).toBe('31.25%')
  copia.finisci()
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(8))
  await vi.waitFor(() => expect(imagesScreen(wrapper).find('.prog').exists()).toBe(false))
})

test('una rotta in mezzo non ferma le altre', async () => {
  vi.mocked(openImage).mockImplementation(async f => {
    if (f.name.endsWith('.heic')) throw new ImageRefusedError('Formato non supportato: servono JPG, PNG, WebP o GIF.')
    return { format: 'png', thumb: THUMB }
  })
  const { wrapper } = await importing([foto('a.png'), foto('IMG_0042.heic'), foto('c.png')])
  await vi.waitFor(() => expect(snack(wrapper)).toContain('2 immagini importate, 1 no: «IMG_0042.heic».'))
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['a', 'c']))
})

test('con più rifiuti si nomina il primo nell\'ordine di scelta', async () => {
  vi.mocked(openImage).mockImplementation(async f => {
    if (f.name.startsWith('no')) throw new Error('Immagine illeggibile')
    return { format: 'png', thumb: THUMB }
  })
  const { wrapper } = await importing([foto('no-1.png'), foto('b.png'), foto('no-2.png'), foto('no-3.png')])
  await vi.waitFor(() => expect(snack(wrapper)).toContain('1 immagine importata, 3 no: «no-1.png» e altre 2.'))
})

test('uscendo a metà l\'import continua, e rientrando si vede l\'avanzamento', async () => {
  const copia = sospesaAlla(2)
  const { wrapper, repo } = await importing([foto('a.png'), foto('b.png'), foto('c.png')])
  await vi.waitFor(() => expect(copyToPrivate).toHaveBeenCalledTimes(2))
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual([]))
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(imagesScreen(wrapper).text()).toContain('Importazione in corso… 2 di 3'))
  // un secondo import non parte finché il primo non è finito
  await imagesScreen(wrapper).get('.fab').trigger('click')
  expect(pickImages).toHaveBeenCalledTimes(1)
  copia.finisci()
  await vi.waitFor(async () => expect(await repo.documents('image')).toHaveLength(3))
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['a', 'b', 'c']))
  expect(rows(wrapper).some(r => r.text().includes('File mancante'))).toBe(false)
  expect(env.presenti).toHaveLength(3)
})

test('se una copia fallisce le altre entrano', async () => {
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name) => {
    env.presenti.push(name)
    throw new Error('disco pieno')
  })
  // si importa dall'ultima: a fallire è «c»
  const { wrapper, repo } = await importing([foto('a.png'), foto('b.png'), foto('c.png')])
  await vi.waitFor(() => expect(snack(wrapper)).toContain('2 immagini importate, 1 no: «c.png».'))
  expect((await repo.documents('image')).map(d => d.name)).toEqual(['a', 'b'])
  expect(env.presenti).toHaveLength(2)
})

test('una riga tenuta premuta mentre si apre «Nuova immagine» non fa sparire l\'importazione', async () => {
  let pronta = () => {}
  vi.mocked(openImage).mockImplementationOnce(() => new Promise(r => { pronta = () => r({ format: 'png', thumb: THUMB }) }))
  const { wrapper, repo } = await mountApp()
  await repo.addDocument({ kind: 'image', name: 'Vecchia', fileName: 'v.png', size: 1, thumb: null, categoryId: null, reserved: false })
  vi.mocked(pickImages).mockResolvedValueOnce([foto('nuova.png')])
  await openFromMenu(wrapper, 'Immagini')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  await imagesScreen(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(openImage).toHaveBeenCalled())
  // il dito si appoggia sulla riga, e il pannello si apre prima che la pressione lunga scatti
  await rows(wrapper)[0].get('.row-main').trigger('pointerdown', { clientX: 10, clientY: 10 })
  pronta()
  await panelOpen(wrapper)
  await settle(LONG_PRESS_MS + 100)
  expect(sheet(wrapper).get('h2').text()).toBe('Nuova immagine')
  await button(sheet(wrapper), 'Salva').trigger('click')
  // l'orologio dei test è fermo: le due schede hanno la stessa data, quindi l'ordine non conta
  await vi.waitFor(async () => expect((await repo.documents('image')).map(d => d.name).sort()).toEqual(['Vecchia', 'nuova']))
})
