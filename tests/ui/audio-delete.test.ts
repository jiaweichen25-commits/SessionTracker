/**
 * Eliminare un audio, importare un backup ed esportarlo mentre si ascolta (spec Audio §7.9, §8 e §9): cosa si ferma, cosa no, e quale
 * punto resta nella scheda. Il lettore vero è finto.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { toJson } from '../../src/core/export/backup'
import type { AudioDocument } from '../../src/core/model'
import type { SessionDb } from '../../src/db/schema'
import { deleteDocuments } from '../../src/platform/documentFiles'
import { saveAndShare } from '../../src/platform/files'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { useSnackbar } from '../../src/ui/snackbar'
import { freshRepo, putAudioRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { button, longPress, mountApp, openFromMenu, pressBack, screen, settle, sheet, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['a.mp3', 'b.mp3']),
  deleteDocuments: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/files', () => ({ saveAndShare: vi.fn(async () => {}) }))

enableAutoUnmount(afterEach)
afterEach(() => {
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
  vi.restoreAllMocks()
  vi.mocked(deleteDocuments).mockReset().mockResolvedValue(undefined)
  vi.mocked(saveAndShare).mockReset().mockResolvedValue(undefined)
})

const player = usePlayer()
const card = async (db: SessionDb, id = 'a') => (await db.documents.get(id)) as AudioDocument

/** Due audio, «Uno» e «Due»; suona «Uno», arrivato a 320 secondi, e si è nell'elenco. */
async function listening() {
  const { wrapper, db, repo } = await mountApp()
  await putAudioRow(db, { id: 'a', name: 'Uno', fileName: 'a.mp3', durationMs: 600_000, createdAt: 2 })
  await putAudioRow(db, { id: 'b', name: 'Due', fileName: 'b.mp3', durationMs: 600_000, createdAt: 1 })
  await openFromMenu(wrapper, 'Audio')
  await vi.waitFor(() => expect(screen(wrapper, 'Audio').findAll('.row')).toHaveLength(2))
  await player.play(repo, 'a')
  fakePlayer.emit({ positionMs: 320_000 })
  pressBack()
  await wrapper.vm.$nextTick()
  return { wrapper, db, repo }
}

/** Elimina l'audio con quel nome dal suo pannello. */
async function remove(wrapper: VueWrapper, name: string) {
  const row = screen(wrapper, 'Audio').findAll('.row').find(r => r.get('.headline').text() === name)!
  await longPress(row.get('.row-main'))
  await vi.waitFor(() => expect((sheet(wrapper).get('input').element as HTMLInputElement).value).toBe(name))
  await sheet(wrapper).findAll('button').find(b => b.text().includes('Elimina'))!.trigger('click')
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Audio eliminato'))
}

/** Sceglie un backup nelle Impostazioni e conferma. */
async function importBackup(wrapper: VueWrapper, json: string) {
  await openFromMenu(wrapper, 'Impostazioni')
  const input = screen(wrapper, 'Impostazioni').get('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File([json], 'backup.json')], configurable: true })
  await input.trigger('change')
  await vi.waitFor(() => expect(stack()).toEqual(['settings', 'dialog']))
  await button(wrapper.get('.dialog'), 'Sostituisci').trigger('click')
}

/** Un backup con dentro solo «Uno», arrivato a 100 secondi. */
async function backup(): Promise<string> {
  const other = await freshRepo()
  await putAudioRow(other.db, { id: 'a', name: 'Uno', fileName: 'a.mp3', durationMs: 600_000, lastPositionMs: 100_000 })
  return toJson(await other.repo.exportData())
}

test('eliminare quello in ascolto lo ferma, e «Annulla» rimette la scheda con il punto giusto', async () => {
  const { wrapper, db } = await listening()
  await remove(wrapper, 'Uno')
  expect(fakePlayer.sent('close')).toHaveLength(1)
  expect(player.id.value).toBeNull()
  expect(wrapper.find('.mini').exists()).toBe(false)
  await button(wrapper.get('.snackbar'), 'Annulla').trigger('click')
  await vi.waitFor(async () => expect((await card(db)).deletedAt).toBeNull())
  expect((await card(db)).lastPositionMs).toBe(320_000)
  // l'audio non riparte da solo
  await settle()
  expect(player.id.value).toBeNull()
  expect(fakePlayer.sent('play')).toHaveLength(1)
})

test('eliminare un altro audio non ferma quello in ascolto', async () => {
  const { wrapper } = await listening()
  await remove(wrapper, 'Due')
  expect(fakePlayer.sent('close')).toEqual([])
  expect(player.id.value).toBe('a')
})

test('se il lettore non risponde l\'audio si elimina lo stesso', async () => {
  const { wrapper, db } = await listening()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(fakePlayer, 'savedPositions').mockRejectedValue(new Error('niente'))
  await remove(wrapper, 'Uno')
  expect((await card(db)).deletedAt).not.toBeNull()
})

test('importare un backup mentre suona: prima si ferma, poi si importa, e vince il punto del backup', async () => {
  const { wrapper, db, repo } = await listening()
  const importData = repo.importData
  let stopped: string | null | undefined
  vi.spyOn(repo, 'importData').mockImplementation(async data => {
    stopped = player.id.value
    return importData(data)
  })
  await importBackup(wrapper, await backup())
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Backup importato'))
  expect(stopped).toBeNull()
  await settle()
  expect((await card(db)).lastPositionMs).toBe(100_000)
  expect(deleteDocuments).toHaveBeenCalledWith(['b.mp3'])
  // da qui in poi si ascolta di nuovo
  await player.play(repo, 'a')
  expect(fakePlayer.sent('play').at(-1)![0]).toMatchObject([{ id: 'a', positionMs: 100_000 }])
})

test('un evento arrivato durante l\'import non scrive niente', async () => {
  const { wrapper, db, repo } = await listening()
  const importData = repo.importData
  vi.spyOn(repo, 'importData').mockImplementation(async data => {
    fakePlayer.emit({ playing: false, positionMs: 999 })
    const orphans = await importData(data)
    fakePlayer.saved = { a: 555_000 }
    fakePlayer.emit({ playing: false })
    await settle(50)
    expect((await card(db)).lastPositionMs).toBe(100_000)
    fakePlayer.saved = {}
    return orphans
  })
  await importBackup(wrapper, await backup())
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Backup importato'))
  expect((await card(db)).lastPositionMs).toBe(100_000)
})

test('se l\'import fallisce il punto è quello raggiunto, e il lettore torna a funzionare', async () => {
  const { wrapper, db, repo } = await listening()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(repo, 'importData').mockRejectedValue(new Error('scrittura fallita'))
  await importBackup(wrapper, await backup())
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Import non riuscito'))
  expect((await card(db)).lastPositionMs).toBe(320_000)
  await player.play(repo, 'b')
  expect(player.id.value).toBe('b')
  expect(fakePlayer.sent('play')).toHaveLength(2)
})

test('se il lettore non risponde il backup si importa lo stesso', async () => {
  const { wrapper, db } = await listening()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(fakePlayer, 'close').mockRejectedValue(new Error('niente'))
  await importBackup(wrapper, await backup())
  await vi.waitFor(() => expect(wrapper.get('.snackbar.show').text()).toContain('Backup importato'))
  expect(await db.documents.count()).toBe(1)
})

test('il backup esportato ha il punto dell\'audio in ascolto, che non si ferma', async () => {
  const { wrapper } = await listening()
  fakePlayer.saved = { a: 320_000 }
  await openFromMenu(wrapper, 'Esporta')
  await screen(wrapper, 'Esporta').findAll('button').find(b => b.text().includes('Backup completo'))!.trigger('click')
  await vi.waitFor(() => expect(saveAndShare).toHaveBeenCalled())
  const saved = JSON.parse(vi.mocked(saveAndShare).mock.calls[0][2] as string)
  expect(saved.documents.find((d: AudioDocument) => d.id === 'a').lastPositionMs).toBe(320_000)
  expect(player.state.value?.playing).toBe(true)
  expect(fakePlayer.sent('close')).toEqual([])
})
