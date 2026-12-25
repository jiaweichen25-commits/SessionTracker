/**
 * La schermata «Audio» (spec Audio §7.1 e §7.2): la voce nel menù, le righe con durata, categoria e data, quella che si sta ascoltando,
 * il tocco che la apre e la fa partire, «File mancante» e gli stati vuoti. Il lettore è finto.
 */
import { nextTick } from 'vue'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { useLayers } from '../../src/ui/layers'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow, putDocumentRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { mountApp, openFromMenu, pressBack, screen, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
// La cartella privata è finta: `files` dice quali file ci sono davvero.
const env = vi.hoisted(() => ({ files: [] as string[] }))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => env.files),
  deleteDocuments: vi.fn(async () => {}),
}))

enableAutoUnmount(afterEach)
beforeEach(() => {
  env.files = ['a1.mp3', 'a2.m4a', 'd1.pdf']
})
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
})

const audioScreen = (w: VueWrapper) => screen(w, 'Audio')
const rows = (w: VueWrapper) => audioScreen(w).findAll('.row')
/** I pezzi della riga di supporto, puntini compresi; davanti al testo c'è il nome dell'icona. */
const pieces = (w: VueWrapper, i: number) => [...rows(w)[i].get('.supporting').element.children].map(e => e.textContent?.trim())

/** Un podcast di Inglese e un vocale senza durata né categoria, più un PDF; è aperta «Audio». */
async function withAudios() {
  const { wrapper, db, repo } = await mountApp()
  const english = await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  await putAudioRow(db, { id: 'a', fileName: 'a1.mp3', name: 'Podcast — lezione 4', durationMs: 1_128_000, categoryId: english.id, createdAt: new Date(2026, 11, 7).getTime() })
  await putAudioRow(db, { id: 'b', fileName: 'a2.m4a', name: 'Vocale', durationMs: null, createdAt: new Date(2026, 11, 8).getTime() })
  await putDocumentRow(db, { id: 'p', fileName: 'd1.pdf', name: 'Reti — lezione 4' })
  await openFromMenu(wrapper, 'Audio')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(2))
  await vi.waitFor(() => expect(rows(wrapper)[1].text()).toContain('Inglese'))
  return { wrapper, db, repo }
}

test('la voce apre la sua schermata, ha la sua icona e il menù la segna come attuale', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Audio')
  expect(stack()).toEqual(['audio'])
  expect(audioScreen(wrapper).get('.title').text()).toBe('Audio')
  await wrapper.get('[aria-label^="Apri il menù"]').trigger('click')
  const voce = wrapper.findAll('.nav-item').find(i => i.get('.nav-label').element.firstChild?.textContent === 'Audio')!
  expect(voce.find('svg.ms').exists()).toBe(true)
  expect(voce.attributes('aria-current')).toBe('page')
})

test('ogni riga ha durata, categoria e data, nell\'ordine', async () => {
  const { wrapper } = await withAudios()
  expect(rows(wrapper).map(r => r.get('.headline').text())).toEqual(['Vocale', 'Podcast — lezione 4'])
  expect(pieces(wrapper, 1)).toEqual(['squareInglese', '·', '18:48', '·', 'lun 7 dic'])
})

test('senza durata la riga non ha né durata né un puntino di troppo', async () => {
  const { wrapper } = await withAudios()
  expect(pieces(wrapper, 0)).toEqual(['mar 8 dic'])
})

test('un tocco apre il lettore e fa partire l\'audio; Indietro torna all\'elenco e l\'audio continua', async () => {
  const { wrapper } = await withAudios()
  await rows(wrapper)[1].get('.row-main').trigger('click')
  expect(stack()).toEqual(['audio', 'player'])
  await vi.waitFor(() => expect(fakePlayer.sent('play').map(c => c[1])).toEqual(['a']))
  await nextTick()
  expect(screen(wrapper, 'Lettore audio').get('h1').text()).toBe('Podcast — lezione 4')
  // sotto, l'elenco non riceve più tocchi
  expect(audioScreen(wrapper).attributes('inert')).toBeDefined()
  pressBack()
  await nextTick()
  expect(stack()).toEqual(['audio'])
  expect(fakePlayer.sent('pause')).toEqual([])
})

test('toccare quello già caricato apre il lettore e basta', async () => {
  const { wrapper } = await withAudios()
  await rows(wrapper)[1].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(fakePlayer.sent('play')).toHaveLength(1))
  pressBack()
  await nextTick()
  await rows(wrapper)[1].get('.row-main').trigger('click')
  expect(stack()).toEqual(['audio', 'player'])
  expect(fakePlayer.calls.map(c => c[0])).toEqual(['play'])
})

test('la riga dice «In ascolto», e «In pausa» quando si ferma; le altre niente', async () => {
  const { wrapper } = await withAudios()
  await rows(wrapper)[1].get('.row-main').trigger('click')
  await vi.waitFor(() => expect(fakePlayer.sent('play')).toHaveLength(1))
  await nextTick()
  const status = () => rows(wrapper)[1].get('.status')
  expect(status().get('.ms').text()).toBe('graphic_eq')
  expect(pieces(wrapper, 1)).toEqual(['graphic_eqIn ascolto', '·', 'squareInglese', '·', '18:48', '·', 'lun 7 dic'])
  expect(rows(wrapper)[0].find('.status').exists()).toBe(false)
  fakePlayer.emit({ playing: false })
  await nextTick()
  expect(status().text()).toContain('In pausa')
  expect(status().get('.ms').text()).toBe('pause')
})

test('«File mancante» non si apre', async () => {
  env.files = ['a2.m4a']
  const { wrapper } = await withAudios()
  await vi.waitFor(() => expect(rows(wrapper)[1].text()).toContain('File mancante'))
  await rows(wrapper)[1].get('.row-main').trigger('click')
  await nextTick()
  expect(stack()).toEqual(['audio'])
  expect(wrapper.get('.snackbar').text()).toContain('Il file non c\'è più. Reimporta l\'audio.')
})

test('stati vuoti: senza audio, e con un filtro', async () => {
  const { wrapper, repo } = await mountApp()
  await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  await openFromMenu(wrapper, 'Audio')
  await vi.waitFor(() => expect(audioScreen(wrapper).text()).toContain('Nessun audio'))
  expect(audioScreen(wrapper).text()).toContain('Importa un podcast o una lezione: restano solo sul telefono.')
  expect(audioScreen(wrapper).get('.fab').attributes('aria-label')).toBe('Importa audio')
  await vi.waitFor(() => expect(audioScreen(wrapper).findAll('.chip').map(c => c.text())).toEqual(['checkTutti', 'checkshield_lockRiservata', expect.stringContaining('Inglese')]))
  await audioScreen(wrapper).findAll('.chip')[2].trigger('click')
  expect(audioScreen(wrapper).text()).toContain('Nessun audio in questa categoria')
})
