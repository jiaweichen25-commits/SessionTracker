/**
 * «Modifica audio», il pannello che si apre tenendo premuta una riga di «Audio» (spec Audio §7.9): rinominare, cambiare categoria ed eliminare,
 * anche quando è l'audio che si sta ascoltando. Il lettore è finto.
 */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import type { Track } from '../../src/platform/audioPlayer'
import { useLayers } from '../../src/ui/layers'
import { usePlayer } from '../../src/ui/player'
import { useSnackbar } from '../../src/ui/snackbar'
import { putAudioRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { button, chip, longPress, mountApp, openFromMenu, screen, sheet, stack } from './helpers'

vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({
  listDocumentFiles: vi.fn(async () => ['a.mp3']),
  deleteDocuments: vi.fn(async () => {}),
}))

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  useLayers().closeAll()
  useSnackbar().hide()
  fakePlayer.reset()
})

const rows = (w: VueWrapper) => screen(w, 'Audio').findAll('.row')
const nameValue = (w: VueWrapper) => (sheet(w).get('.field input').element as HTMLInputElement).value

/** Un audio, «Podcast», con il suo pannello aperto dalla pressione lunga; se `suona`, è anche quello che si sta ascoltando. */
async function editing({ suona = false } = {}) {
  const { wrapper, db, repo } = await mountApp()
  const english = await repo.addCategory({ name: 'Inglese', kind: 'audio', colorIndex: 2, shape: 'square' })
  await putAudioRow(db, { id: 'a', name: 'Podcast' })
  await openFromMenu(wrapper, 'Audio')
  await vi.waitFor(() => expect(rows(wrapper)).toHaveLength(1))
  if (suona) {
    await usePlayer().play(repo, 'a')
    useLayers().close()
  }
  await longPress(rows(wrapper)[0].get('.row-main'))
  expect(stack()).toEqual(['audio', 'sheet'])
  await vi.waitFor(() => expect(nameValue(wrapper)).toBe('Podcast'))
  return { wrapper, db, repo, english }
}

test('«Modifica audio» rinomina e cambia categoria', async () => {
  const { wrapper, repo, english } = await editing()
  expect(sheet(wrapper).get('h2').text()).toBe('Modifica audio')
  expect(sheet(wrapper).find('.sheet-head').exists()).toBe(false)
  await sheet(wrapper).get('.field input').setValue('Lezione 4')
  await vi.waitFor(() => expect(chip(wrapper, 'Inglese')).toBeTruthy())
  await chip(wrapper, 'Inglese').trigger('click')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(async () => expect((await repo.documents('audio'))[0]).toMatchObject({ name: 'Lezione 4', categoryId: english.id }))
})

test('rinominando quello che suona cambia anche nella notifica, e non si ferma', async () => {
  const { wrapper } = await editing({ suona: true })
  await sheet(wrapper).get('.field input').setValue('Lezione 4')
  await button(sheet(wrapper), 'Salva').trigger('click')
  await vi.waitFor(() => expect((fakePlayer.sent('setQueue').at(-1)?.[0] as Track[])?.[0].title).toBe('Lezione 4'))
  expect(usePlayer().state.value).toMatchObject({ id: 'a', playing: true })
})

test('eliminandolo la snackbar dice «Audio eliminato» e Annulla lo rimette', async () => {
  const { wrapper, repo } = await editing()
  await sheet(wrapper).get('.act.danger').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('audio')).toHaveLength(0))
  await vi.waitFor(() => expect(wrapper.get('.snackbar').text()).toContain('Audio eliminato'))
  await wrapper.get('.snackbar .snack-action').trigger('click')
  await vi.waitFor(async () => expect(await repo.documents('audio')).toHaveLength(1))
})
