/**
 * L'import dei video (spec Video §7.3): uno solo chiede nome e categoria, più d'uno entrano da soli; l'originale si controlla prima di
 * copiarlo, la copia prima di farne una scheda; lo spazio si guarda per tutti prima di cominciare; e «Annulla» funziona fino all'ultimo.
 * Selettore, copia e spazio sono finti, il controllo è quello vero su un <video> finto (fakeVideo.ts).
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { pickImages } from '../../src/platform/images'
import { freeSpace, ImportStopped, type PickedVideo, pickVideos } from '../../src/platform/videos'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { fakeVideo, installVideo } from './fakeVideo'
import { button, chip, mountApp, openFromMenu, pressBack, screen, settle, sheet, stack } from './helpers'

vi.mock('../../src/platform/videos', async () => ({
  ...(await vi.importActual<object>('../../src/platform/videos')),
  pickVideos: vi.fn(async () => []),
  freeSpace: vi.fn(async () => 1e12),
  videoSource: vi.fn(async (fileName: string) => ({ url: `/file/${fileName}`, release: () => {} })),
}))
vi.mock('../../src/platform/images', async () => ({
  ...(await vi.importActual<object>('../../src/platform/images')),
  pickImages: vi.fn(async () => []),
  openImage: vi.fn(async () => ({ format: 'png', thumb: null })),
}))
/** La cartella privata finta: `present` è ciò che c'è davvero, comprese le copie cominciate. */
const env = vi.hoisted(() => ({ present: [] as string[], landImage: () => {} }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [...env.present]),
  copyToPrivate: vi.fn((_f: File, name: string) => {
    env.present.push(name)
    return new Promise<void>(r => (env.landImage = r))
  }),
  deleteDocuments: vi.fn(async (names: string[]) => {
    env.present = env.present.filter(f => !names.includes(f))
  }),
}))
const lock = vi.hoisted(() => ({ lockAvailable: vi.fn(async () => true), unlock: vi.fn(async () => true), setSecureScreen: vi.fn(async () => {}) }))
vi.mock('../../src/platform/deviceLock', () => lock)

installVideo()
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect() {}, drawImage() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) } as never)
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/webp;foto'
})
afterEach(() => {
  vi.useRealTimers()
  env.present = []
  fakeVideo.reset()
  useLayers().closeAll()
  useSnackbar().hide()
  vi.clearAllMocks()
})

const videos = (w: VueWrapper) => screen(w, 'Video')
const names = (w: VueWrapper) => videos(w).findAll('.row').map(r => r.get('.headline').text())
const snack = (w: VueWrapper, text: string) => vi.waitFor(() => expect(w.get('.snackbar.show').text()).toContain(text))
const cancel = (w: VueWrapper) => button(w.get('.prog') as never, 'Annulla')

/** Un originale scelto dal telefono. La copia arriva a metà e poi finisce; con `hold` resta lì finché non si chiama `land`, o la si annulla. */
function picked(name: string, { size = 777 as number | null, hold = false, fails = null as Error | null, local = true } = {}) {
  const video = {
    name,
    size,
    url: `/picked/${name}`,
    release: vi.fn(),
    isLocal: vi.fn(async () => local),
    land: () => {},
    copyTo: vi.fn((fileName: string, onProgress: (f: number) => void, signal: AbortSignal) => {
      if (signal.aborted) return Promise.reject(new ImportStopped('cancelled'))
      env.present.push(fileName)
      onProgress(0.4)
      if (fails) return Promise.reject(fails)
      return new Promise<number>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new ImportStopped('cancelled')))
        video.land = () => resolve(777)
        if (!hold) resolve(777)
      })
    }),
  } satisfies PickedVideo & { land(): void }
  return video
}

/** «Video» aperta su un database vuoto, con la categoria Lezioni, e il «+» toccato dopo aver scelto il filtro numero `filter`: il selettore dà `chosen`. */
async function importing(chosen: PickedVideo[], filter = 0) {
  vi.mocked(pickVideos).mockResolvedValueOnce(chosen)
  const { wrapper, repo } = await mountApp()
  const lessons = await repo.addCategory({ name: 'Lezioni', kind: 'video', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Video')
  await vi.waitFor(() => expect(videos(wrapper).findAll('.filter .chip')).toHaveLength(3))
  await videos(wrapper).findAll('.filter .chip')[filter].trigger('click')
  await videos(wrapper).get('.fab').trigger('click')
  return { wrapper, repo, lessons }
}

/** Il pannello «Nuovo video» si apre e si salva così com'è. */
async function save(w: VueWrapper) {
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  await vi.waitFor(() => expect(button(w, 'Salva')).toBeTruthy())
  await button(w, 'Salva').trigger('click')
}

test('uno solo: pannello con l\'anteprima, e si copia solo dopo Salva', async () => {
  const video = picked('Lezione 4.MP4')
  const { wrapper, repo } = await importing([video])
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  expect(sheet(wrapper).get('h2').text()).toBe('Nuovo video')
  expect(sheet(wrapper).get('.thumb img').attributes('src')).toBe('data:image/webp;foto')
  expect(sheet(wrapper).get('.field-help').text()).toBe('Se lo lasci vuoto resta «Lezione 4».')
  expect(video.copyTo).not.toHaveBeenCalled()
  await save(wrapper)
  await snack(wrapper, 'Video importato.')
  const [doc] = await repo.documents('video')
  expect(doc).toMatchObject({ name: 'Lezione 4', thumb: 'data:image/webp;foto', durationMs: 60_000, size: 777, fileName: `${doc.id}.mp4`, lastPositionMs: 0, speed: 1 })
  // la copia si è spostata a metà e ha mostrato un fotogramma
  expect(fakeVideo.opened).toEqual(['/picked/Lezione 4.MP4', `/file/${doc.fileName}`])
  expect(fakeVideo.sought).toEqual([1, 30, 1])
  expect(names(wrapper)).toEqual(['Lezione 4'])
  expect(videos(wrapper).text()).not.toContain('File mancante')
})

test('chiudendo il pannello non si importa niente', async () => {
  const video = picked('a.mp4')
  const { wrapper, repo } = await importing([video])
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  pressBack()
  await vi.waitFor(() => expect(video.release).toHaveBeenCalled())
  expect(video.copyTo).not.toHaveBeenCalled()
  expect(await repo.documents('video')).toEqual([])
  expect(wrapper.find('.prog').exists()).toBe(false)
})

test('più d\'uno: entrano senza pannello, il primo scelto in cima', async () => {
  const chosen = [picked('Uno.mp4'), picked('Due.mp4', { hold: true }), picked('Tre.mp4')]
  const { wrapper } = await importing(chosen)
  await vi.waitFor(() => expect(wrapper.get('.prog').text()).toContain('2 di 3'))
  await vi.waitFor(() => expect(chosen[1].copyTo).toHaveBeenCalled())
  chosen[1].land()
  await snack(wrapper, '3 video importati.')
  expect(stack()).toEqual(['video'])
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['Uno', 'Due', 'Tre']))
})

test('rifiutato dall\'originale: niente pannello e niente copia', async () => {
  fakeVideo.next = { broken: true }
  const video = picked('vecchio.avi')
  const { wrapper } = await importing([video])
  await snack(wrapper, 'Questo video non si può riprodurre.')
  expect(stack()).toEqual(['video'])
  expect(video.copyTo).not.toHaveBeenCalled()
})

test('un originale che arriva da un\'altra app un pezzo alla volta non si rifiuta: decide la copia', async () => {
  fakeVideo.files = { '/picked/cloud.mp4': { broken: true } }
  const { wrapper, repo } = await importing([picked('cloud.mp4', { local: false })])
  await save(wrapper)
  await snack(wrapper, 'Video importato.')
  expect((await repo.documents('video'))[0]).toMatchObject({ thumb: 'data:image/webp;foto', durationMs: 60_000 })
})

test('copiati meno byte di quelli detti dal telefono: entra, ma si dice di aprirlo prima', async () => {
  const { wrapper, repo } = await importing([picked('a.mp4', { size: 1000 })])
  await save(wrapper)
  await snack(wrapper, "Video importato, ma il controllo non è riuscito: aprilo prima di cancellare l'originale.")
  expect(await repo.documents('video')).toHaveLength(1)
})

test('con più video, uno rifiutato non ferma gli altri', async () => {
  fakeVideo.files = { '/picked/b.avi': { width: 0, height: 0 } }
  const { wrapper } = await importing([picked('a.mp4'), picked('b.avi')])
  await snack(wrapper, '1 video importato, 1 no: «b.avi».')
})

test('rifiutato dalla copia: il file si cancella', async () => {
  fakeVideo.files = { '/picked/a.mp4': { width: 640 } }
  fakeVideo.next = { broken: true }
  const { wrapper, repo } = await importing([picked('a.mp4')])
  await save(wrapper)
  await snack(wrapper, 'Questo video non si può riprodurre.')
  expect(env.present).toEqual([])
  expect(await repo.documents('video')).toEqual([])
})

test('originale senza risposta: dopo 5 secondi si va avanti, e l\'anteprima è quella della copia', async () => {
  fakeVideo.files = { '/picked/a.mp4': { silent: true } }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true, advanceTimeDelta: 100 })
  const { wrapper, repo } = await importing([picked('a.mp4')])
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(1))
  await vi.advanceTimersByTimeAsync(5000)
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  expect(sheet(wrapper).get('.thumb svg.ms').attributes('data-icon')).toBe('video')
  await save(wrapper)
  await snack(wrapper, 'Video importato.')
  expect((await repo.documents('video'))[0].thumb).toBe('data:image/webp;foto')
})

test('controllo della copia scaduto: entra, e il messaggio lo dice', async () => {
  fakeVideo.files = { '/picked/a.mp4': { duration: 90 }, '/picked/b.mp4': {} }
  fakeVideo.next = { silent: true }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true, advanceTimeDelta: 100 })
  const { wrapper, repo } = await importing([picked('a.mp4')])
  await save(wrapper)
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(2))
  await vi.advanceTimersByTimeAsync(15_000)
  await snack(wrapper, "Video importato, ma il controllo non è riuscito: aprilo prima di cancellare l'originale.")
  // quello che si era letto dall'originale resta
  expect((await repo.documents('video'))[0]).toMatchObject({ durationMs: 90_000, thumb: 'data:image/webp;foto' })

  vi.mocked(pickVideos).mockResolvedValueOnce([picked('a.mp4'), picked('b.mp4')])
  await videos(wrapper).get('.fab').trigger('click')
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(4))
  await vi.advanceTimersByTimeAsync(15_000)
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(6))
  await vi.advanceTimersByTimeAsync(15_000)
  await snack(wrapper, '2 video importati. Da aprire prima di cancellare gli originali: «a» e un altro.')
})

test('non ci stanno: non si copia niente', async () => {
  vi.mocked(freeSpace).mockResolvedValueOnce(2.1e9)
  const chosen = [picked('a.mp4', { size: 1e9 }), picked('b.mp4', { size: 1e9 })]
  const { wrapper } = await importing(chosen)
  await snack(wrapper, 'Spazio insufficiente: servono 2,2 GB, liberi 2,1 GB.')
  expect(chosen.some(v => v.copyTo.mock.calls.length > 0)).toBe(false)
  expect(chosen.every(v => v.release.mock.calls.length > 0)).toBe(true)
})

test('lo spazio finisce a metà: il pezzo sparisce e si dice chi manca', async () => {
  // si va dall'ultimo al primo: entra «Tre», su «Due» finisce lo spazio
  const chosen = [picked('Uno.mp4'), picked('Due.mp4', { fails: new ImportStopped('space') }), picked('Tre.mp4')]
  const { wrapper } = await importing(chosen)
  await snack(wrapper, 'Spazio insufficiente. 1 di 3 importati, mancano «Uno» e un altro.')
  expect(chosen[0].copyTo).not.toHaveBeenCalled()
  expect(env.present).toHaveLength(1)
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['Tre']))
})

test('Annulla durante la copia: niente scheda, niente file', async () => {
  const video = picked('a.mp4', { hold: true })
  const { wrapper, repo } = await importing([video])
  await save(wrapper)
  await vi.waitFor(() => expect(wrapper.get('.prog').text()).toContain('40%'))
  expect(env.present).toHaveLength(1)
  await cancel(wrapper).trigger('click')
  await snack(wrapper, 'Importazione annullata.')
  expect(env.present).toEqual([])
  expect(await repo.documents('video')).toEqual([])
  expect(wrapper.find('.prog').exists()).toBe(false)
  expect(video.release).toHaveBeenCalled()
})

test('Annulla con più video: quelli entrati restano, e si dice chi manca, compresi i rifiutati', async () => {
  fakeVideo.files = { '/picked/Tre.avi': { broken: true } }
  const chosen = [picked('Uno.mp4'), picked('Due.mp4', { hold: true }), picked('Tre.avi'), picked('Quattro.mp4')]
  const { wrapper } = await importing(chosen)
  await vi.waitFor(() => expect(chosen[1].copyTo).toHaveBeenCalled())
  await cancel(wrapper).trigger('click')
  await snack(wrapper, 'Importazione annullata. 1 di 4 importati, mancano «Uno» e altri 2.')
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['Quattro']))
  expect(env.present).toHaveLength(1)
})

test('Annulla mentre si controlla la copia: niente scheda, niente file', async () => {
  fakeVideo.files = { '/picked/a.mp4': {} , '/picked/b.mp4': {} }
  fakeVideo.next = { silent: true }
  const { wrapper, repo } = await importing([picked('a.mp4')])
  await save(wrapper)
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(2))
  await cancel(wrapper).trigger('click')
  await snack(wrapper, 'Importazione annullata.')
  expect(env.present).toEqual([])
  expect(await repo.documents('video')).toEqual([])
})

test('da un\'altra sezione: avanzamento, Annulla, e il «+» dice che un import è in corso', async () => {
  const chosen = [picked('a.mp4', { hold: true }), picked('b.mp4', { hold: true })]
  const { wrapper } = await importing(chosen)
  await vi.waitFor(() => expect(chosen[1].copyTo).toHaveBeenCalled())
  pressBack()
  await openFromMenu(wrapper, 'Immagini')
  const images = screen(wrapper, 'Immagini')
  expect(images.get('.prog').text()).toContain('1 di 2')
  await images.get('.fab').trigger('click')
  await snack(wrapper, "Un'importazione è già in corso.")
  expect(pickImages).not.toHaveBeenCalled()
  await button(images.get('.prog') as never, 'Annulla').trigger('click')
  await snack(wrapper, 'Importazione annullata.')
})

test('un import di immagini non ha «Annulla»', async () => {
  vi.mocked(pickImages).mockResolvedValueOnce([new File(['1'], 'a.png'), new File(['2'], 'b.png')])
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Immagini')
  await screen(wrapper, 'Immagini').get('.fab').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('.prog').exists()).toBe(true))
  expect(wrapper.get('.prog').find('button').exists()).toBe(false)
  await vi.waitFor(() => expect(env.present).toHaveLength(1))
  env.landImage()
  await vi.waitFor(() => expect(env.present).toHaveLength(2))
  env.landImage()
  await snack(wrapper, '2 immagini importate.')
})

test('dal filtro «Riservata» entra riservato; dal filtro di una categoria entra lì', async () => {
  const { wrapper, repo, lessons } = await importing([picked('a.mp4'), picked('b.mp4')], 2)
  await snack(wrapper, '2 video importati.')
  expect((await repo.documents('video')).map(d => [d.categoryId, d.reserved])).toEqual([[lessons.id, false], [lessons.id, false]])
  vi.mocked(pickVideos).mockResolvedValueOnce([picked('c.mp4'), picked('d.mp4')])
  await videos(wrapper).findAll('.filter .chip')[1].trigger('click')
  await videos(wrapper).get('.fab').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('video')).filter(d => d.reserved).map(d => [d.name, d.categoryId])).toEqual([['c', null], ['d', null]]))
})

test('il pannello parte dalla categoria del filtro', async () => {
  const { wrapper } = await importing([picked('a.mp4')], 2)
  await vi.waitFor(() => expect(stack()).toEqual(['video', 'sheet']))
  await vi.waitFor(() => expect(chip(wrapper, 'Lezioni')?.attributes('aria-pressed')).toBe('true'))
})

test('uscendo dalla schermata la copia finisce, e il pannello non si apre sopra altro', async () => {
  let choose = (_: PickedVideo[]) => {}
  const { wrapper, repo } = await mountApp()
  vi.mocked(pickVideos).mockImplementationOnce(() => new Promise(r => (choose = r)))
  await openFromMenu(wrapper, 'Video')
  await videos(wrapper).get('.fab').trigger('click')
  pressBack()
  await vi.waitFor(() => expect(stack()).toEqual([]))
  choose([picked('a.mp4')])
  await snack(wrapper, 'Video importato.')
  expect(stack()).toEqual([])
  expect((await repo.documents('video')).map(d => d.name)).toEqual(['a'])
})

test('gli originali scelti si liberano sempre', async () => {
  const chosen = [picked('a.mp4', { fails: new Error('disco rotto') }), picked('b.mp4')]
  const { wrapper } = await importing(chosen)
  await snack(wrapper, '1 video importato, 1 no: «a.mp4».')
  await settle(20)
  expect(chosen.map(v => v.release.mock.calls.length)).toEqual([1, 1])
})
