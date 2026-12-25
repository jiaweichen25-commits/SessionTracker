/**
 * L'import degli audio dalla schermata «Audio» (spec Audio §7.3): uno solo chiede nome e categoria, più d'uno entrano da soli; la durata si
 * legge dopo la copia, e un file che non si può suonare non lascia né copia né scheda. Il lettore e la cartella privata sono finti.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { AudioRefusedError, pickAudio } from '../../src/platform/audioPlayer'
import { copyToPrivate } from '../../src/platform/documentFiles'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { fakePlayer } from './fakePlayer'
import { button, chip, mountApp, openFromMenu, pressBack, screen, settle, sheet, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
  pickAudio: vi.fn(async () => []),
}))
/** La cartella privata finta: `presenti` è ciò che c'è davvero, comprese le copie cominciate. */
const env = vi.hoisted(() => ({ presenti: [] as string[], /** Il nome del file scelto, per ogni copia. */ da: {} as Record<string, string> }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => [...env.presenti]),
  copyToPrivate: vi.fn(async (f: File, name: string) => {
    env.presenti.push(name)
    env.da[name] = f.name
  }),
  deleteDocuments: vi.fn(async (names: string[]) => {
    env.presenti = env.presenti.filter(f => !names.includes(f))
  }),
}))

enableAutoUnmount(afterEach)
/** La durata di ogni file, secondo il nome che aveva quando è stato scelto. */
let durate: Record<string, number | null>
beforeEach(() => {
  durate = {}
  vi.spyOn(fakePlayer, 'duration').mockImplementation(async fileName => {
    const nome = env.da[fileName]
    if (!(nome in durate)) throw new AudioRefusedError()
    return durate[nome]
  })
})
afterEach(() => {
  env.presenti = []
  env.da = {}
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.clearAllMocks()
})

const audioScreen = (w: VueWrapper) => screen(w, 'Audio')
const names = (w: VueWrapper) => audioScreen(w).findAll('.row').map(r => r.get('.headline').text())
const snack = (w: VueWrapper) => w.get('.snackbar').text()
const file = (name: string) => new File(['12345678'], name)

/** «Audio» aperta su un database vuoto, con la categoria Inglese (scelta nel filtro se `filtro`), e il «+» toccato: il selettore dà `scelti`. */
async function importing(scelti: File[], { filtro = false } = {}) {
  vi.mocked(pickAudio).mockResolvedValueOnce(scelti)
  const { wrapper, repo } = await mountApp()
  const english = await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Audio')
  await vi.waitFor(() => expect(audioScreen(wrapper).findAll('.filter .chip')).toHaveLength(3))
  if (filtro) await audioScreen(wrapper).findAll('.filter .chip')[2].trigger('click')
  await audioScreen(wrapper).get('.fab').trigger('click')
  return { wrapper, repo, english }
}

/** Il pannello «Nuovo audio» è aperto. */
const panelOpen = async (w: VueWrapper) => {
  await vi.waitFor(() => expect(stack()).toEqual(['audio', 'sheet']))
  expect(sheet(w).get('h2').text()).toBe('Nuovo audio')
}

test('uno solo: si apre «Nuovo audio», e niente è ancora copiato', async () => {
  const { wrapper, repo } = await importing([file('podcast_completo.mp3')], { filtro: true })
  await panelOpen(wrapper)
  expect(sheet(wrapper).get('.field-help').text()).toBe('Se lo lasci vuoto resta «podcast_completo».')
  expect(sheet(wrapper).find('.sheet-head').exists()).toBe(false)
  await vi.waitFor(() => expect(chip(wrapper, 'Inglese')?.attributes('aria-pressed')).toBe('true'))
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(await repo.documents('audio')).toHaveLength(0)
})

test('Salva copia il file e crea la scheda con la durata', async () => {
  durate = { 'podcast_completo.MP3': 1_128_000 }
  const { wrapper, repo, english } = await importing([file('podcast_completo.MP3')], { filtro: true })
  await panelOpen(wrapper)
  await vi.waitFor(() => expect(chip(wrapper, 'Inglese')).toBeTruthy())
  await sheet(wrapper).get('.field input').setValue('Lezione 4')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('audio')).toHaveLength(1))
  const [doc] = await repo.documents('audio')
  expect(doc).toMatchObject({ kind: 'audio', name: 'Lezione 4', categoryId: english.id, size: 8, durationMs: 1_128_000, lastPositionMs: 0, speed: 1 })
  expect(doc.fileName).toBe(`${doc.id}.mp3`)
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Audio importato.'))
  await vi.waitFor(() => expect(audioScreen(wrapper).get('.row').text()).toContain('18:48'))
  expect(audioScreen(wrapper).get('.row').text()).not.toContain('File mancante')
  // importare non fa partire niente
  expect(fakePlayer.sent('play')).toEqual([])
})

test('un audio senza durata entra lo stesso', async () => {
  durate = { 'vocale.opus': null }
  const { wrapper, repo } = await importing([file('vocale.opus')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('audio')).map(d => [d.name, d.durationMs])).toEqual([['vocale', null]]))
})

test('Annulla non copia niente', async () => {
  const { wrapper, repo } = await importing([file('podcast.mp3')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Annulla').trigger('click')
  await settle(30)
  expect(copyToPrivate).not.toHaveBeenCalled()
  expect(await repo.documents('audio')).toHaveLength(0)
  await audioScreen(wrapper).get('.fab').trigger('click')
  expect(pickAudio).toHaveBeenCalledTimes(2)
})

test('un file che non si può suonare: la copia si cancella e lo dice', async () => {
  const { wrapper, repo } = await importing([file('x.wma')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Questo audio non si può riprodurre.'))
  expect(copyToPrivate).toHaveBeenCalledTimes(1)
  expect(env.presenti).toEqual([])
  expect(await repo.documents('audio')).toHaveLength(0)
})

test('copia fallita: «Importazione non riuscita.», senza avanzi', async () => {
  vi.mocked(copyToPrivate).mockImplementationOnce(async (_f, name) => {
    env.presenti.push(name)
    throw new Error('disco pieno')
  })
  const { wrapper, repo } = await importing([file('podcast.mp3')])
  await panelOpen(wrapper)
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect(snack(wrapper)).toContain('Importazione non riuscita.'))
  expect(env.presenti).toEqual([])
  expect(await repo.documents('audio')).toHaveLength(0)
})

test('più d\'uno: nome del file, la prima scelta in cima, uno rifiutato in mezzo', async () => {
  durate = { 'a.mp3': 1000, 'c.m4a': 3000 }
  const { wrapper, repo, english } = await importing([file('a.mp3'), file('x.wma'), file('c.m4a')], { filtro: true })
  await vi.waitFor(() => expect(snack(wrapper)).toContain('2 audio importati, 1 no: «x.wma».'))
  expect(stack()).toEqual(['audio'])
  await vi.waitFor(() => expect(names(wrapper)).toEqual(['a', 'c']))
  expect((await repo.documents('audio')).map(d => d.categoryId)).toEqual([english.id, english.id])
  expect(env.presenti).toHaveLength(2)
})

test('usciti dalla schermata il pannello non si apre: resta il nome del file', async () => {
  durate = { 'podcast.mp3': 1000 }
  let scegli: (f: File[]) => void = () => {}
  const { wrapper, repo } = await importing([])
  await settle(10)
  vi.mocked(pickAudio).mockImplementationOnce(() => new Promise(r => {
    scegli = r
  }))
  await audioScreen(wrapper).get('.fab').trigger('click')
  pressBack()
  await nextTick()
  scegli([file('podcast.mp3')])
  await vi.waitFor(async () => expect((await repo.documents('audio')).map(d => d.name)).toEqual(['podcast']))
  expect(stack()).toEqual([])
})
