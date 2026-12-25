/**
 * La riproduzione di un video (src/ui/useVideoPlayback.ts, spec Video §7.4 e §7.6): da dove parte, quando il punto torna nella scheda, salti,
 * velocità, «Riascolta piano», il 2× tenendo premuto, e chi ferma chi tra video, audio, cuffie e uscita dall'app.
 * Il <video>, il lettore degli audio, le cuffie e il ciclo di vita dell'app sono finti.
 */
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h, useTemplateRef } from 'vue'
import type { VideoDocument } from '../../src/core/model'
import type { SessionDb } from '../../src/db/schema'
import type { Repo } from '../../src/db/repo'
import { useLayers } from '../../src/ui/layers'
import { usePlayer, usePlayerSync } from '../../src/ui/player'
import { RepoKey } from '../../src/ui/repo'
import { useVideoPlayback } from '../../src/ui/useVideoPlayback'
import { freshRepo, putAudioRow, putVideoRow } from '../db/helpers'
import { fakePlayer } from './fakePlayer'
import { fakeVideo, installVideo } from './fakeVideo'
import { settle } from './helpers'

const phone = vi.hoisted(() => ({ hidden: [] as (() => void)[], visible: [] as (() => void)[], out: [] as (() => void)[], button: [] as (() => void)[] }))
const listen = vi.hoisted(() => (list: (() => void)[]) => (cb: () => void) => {
  list.push(cb)
  return () => void list.splice(list.indexOf(cb), 1)
})
vi.mock('../../src/platform/appLifecycle', () => ({ onAppHidden: listen(phone.hidden), onAppVisible: listen(phone.visible) }))
vi.mock('../../src/platform/videos', async () => ({
  ...(await vi.importActual<object>('../../src/platform/videos')),
  videoSource: vi.fn(async (fileName: string) => ({ url: `/file/${fileName}`, release: () => {} })),
  onHeadphonesOut: listen(phone.out),
  onHeadphoneButton: listen(phone.button),
}))
vi.mock('../../src/platform/audioPlayer', async () => ({
  ...(await vi.importActual<object>('../../src/platform/audioPlayer')),
  audioPlayer: (await import('./fakePlayer')).fakePlayer,
}))
vi.mock('../../src/platform/documentFiles', () => ({ listDocumentFiles: vi.fn(async () => []), deleteDocuments: vi.fn(async () => {}) }))

installVideo()
enableAutoUnmount(afterEach)
afterEach(() => {
  vi.useRealTimers()
  fakeVideo.reset()
  fakePlayer.reset()
  useLayers().closeAll()
  vi.restoreAllMocks()
})

type Playback = ReturnType<typeof useVideoPlayback>
const card = async (db: SessionDb, id = 'v') => (await db.documents.get(id)) as VideoDocument
const saved = async (db: SessionDb, id = 'v') => (await card(db, id)).lastPositionMs

/** Monta il lettore, senza schermata, su un video già nel database, e aspetta che si apra. */
async function watch(repo: Repo, doc: VideoDocument, opens = true) {
  let p!: Playback
  const Host = defineComponent(() => {
    const video = useTemplateRef<HTMLVideoElement>('video')
    p = useVideoPlayback(video, doc)
    return () => h('video', { ref: 'video' })
  })
  const wrapper = mount(Host, { global: { provide: { [RepoKey as symbol]: repo } } })
  const el = wrapper.get('video').element as HTMLVideoElement
  if (opens) await vi.waitFor(() => expect(p.playing.value).toBe(true))
  return { p, el, wrapper }
}

/** Un video di 60 secondi nel database, aperto; `over` cambia la scheda. */
async function watching(over: Partial<VideoDocument> = {}) {
  const { db, repo } = await freshRepo()
  const doc = await putVideoRow(db, { id: 'v', ...over })
  return { db, repo, doc, ...(await watch(repo, doc)) }
}

test('parte dal punto salvato, alla velocità del video', async () => {
  const { p, el } = await watching({ lastPositionMs: 12_000, speed: 1.5 })
  expect(el.src).toBe('/file/v.mp4')
  expect([el.currentTime, el.playbackRate, el.paused]).toEqual([12, 1.5, false])
  expect([p.ready.value, p.position.value, p.duration.value, p.speed.value, p.wide.value]).toEqual([true, 12_000, 60_000, 1.5, true])
})

test('riaperto subito, parte dal punto appena salvato e non da quello dell\'elenco', async () => {
  const { db, repo, doc, p, wrapper } = await watching()
  p.seekBy(30_000)
  wrapper.unmount()
  const again = await watch(repo, doc)
  expect(again.el.currentTime).toBe(30)
  expect(await saved(db)).toBe(30_000)
})

test('un punto oltre la fine, o negli ultimi istanti: dall\'inizio', async () => {
  for (const lastPositionMs of [90_000, 59_500]) {
    const { el, wrapper } = await watching({ lastPositionMs })
    expect(el.currentTime).toBe(0)
    wrapper.unmount()
  }
})

test('un video che non si apre non azzera il punto', async () => {
  fakeVideo.next = { broken: true }
  const { db, repo } = await freshRepo()
  const { p, wrapper } = await watch(repo, await putVideoRow(db, { id: 'v', lastPositionMs: 12_000 }), false)
  await vi.waitFor(() => expect(p.broken.value).toBe(true))
  p.toggle()
  p.seekBy(30_000)
  p.replaySlow()
  phone.hidden.forEach(f => f())
  wrapper.unmount()
  await settle(20)
  expect(await saved(db)).toBe(12_000)
})

test('un video che si rompe a metà tiene il punto a cui era', async () => {
  const { db, p, el } = await watching()
  fakeVideo.tick(el, 7)
  fakeVideo.fail(el)
  expect([p.broken.value, p.playing.value]).toEqual([true, false])
  await vi.waitFor(async () => expect(await saved(db)).toBe(7000))
})

test('salti: mai prima dell\'inizio, mai oltre la fine', async () => {
  const { p, el } = await watching({ lastPositionMs: 5000 })
  p.seekBy(-10_000)
  expect([p.position.value, el.currentTime]).toEqual([0, 0])
  p.seekBy(30_000)
  p.seekBy(20_000)
  expect(el.currentTime).toBe(50)
  p.seekBy(30_000)
  expect(el.currentTime).toBe(60)
  await vi.waitFor(() => expect(p.ended.value).toBe(true))
})

test('alla fine si ferma, il punto torna 0, e si ricomincia', async () => {
  const { db, p, el } = await watching({ lastPositionMs: 55_000 })
  fakeVideo.tick(el, 10)
  expect([p.ended.value, p.playing.value, p.position.value]).toEqual([true, false, 60_000])
  await vi.waitFor(async () => expect(await saved(db)).toBe(0))
  p.toggle()
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
  expect([p.ended.value, el.currentTime]).toEqual([false, 0])
})

test('«Riascolta piano»: −2 s a 0,5×, poi la velocità di prima', async () => {
  const { p, el } = await watching({ lastPositionMs: 20_000, speed: 1.25 })
  p.replaySlow()
  expect([p.slow.value, el.currentTime, el.playbackRate, p.speed.value]).toEqual([true, 18, 0.5, 1.25])
  await settle(5)
  fakeVideo.tick(el, 1)
  // premuto di nuovo: più indietro, ma piano fin dove si era la prima volta
  p.replaySlow()
  await settle(5)
  expect(el.currentTime).toBe(17)
  fakeVideo.tick(el, 2.5)
  expect([p.slow.value, el.playbackRate]).toEqual([true, 0.5])
  fakeVideo.tick(el, 0.6)
  expect([p.slow.value, el.playbackRate]).toEqual([false, 1.25])
})

test('«Riascolta piano» fa ripartire un video fermo, e un salto lo chiude', async () => {
  const { p, el } = await watching({ lastPositionMs: 20_000 })
  p.toggle()
  p.replaySlow()
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
  p.seekBy(30_000)
  expect([p.slow.value, el.playbackRate]).toEqual([false, 1])
})

test('tenendo premuto va a 2×, e la velocità ricordata non cambia', async () => {
  const vibrate = vi.fn(() => true)
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })
  const { db, p, el } = await watching({ lastPositionMs: 20_000, speed: 1.5 })
  p.replaySlow()
  p.hold(true)
  expect([p.held.value, p.slow.value, el.playbackRate, p.speed.value]).toEqual([true, false, 2, 1.5])
  expect(vibrate).toHaveBeenCalledTimes(1)
  p.hold(false)
  expect([p.held.value, el.playbackRate]).toEqual([false, 1.5])
  // finisce anche se il video si ferma da sé
  p.hold(true)
  el.pause()
  await vi.waitFor(() => expect([p.held.value, el.playbackRate]).toEqual([false, 1.5]))
  // in pausa non fa niente
  p.hold(true)
  expect([p.held.value, el.playbackRate, el.paused]).toEqual([false, 1.5, true])
  expect((await card(db)).speed).toBe(1.5)
  Reflect.deleteProperty(navigator, 'vibrate')
})

test('la velocità scelta resta alla scheda, quella mentre si trascina no', async () => {
  const { db, p, el } = await watching()
  p.setSpeed(1.4)
  expect([p.speed.value, el.playbackRate]).toEqual([1.4, 1.4])
  await settle(20)
  expect((await card(db)).speed).toBe(1)
  p.keepSpeed(1.45)
  expect(el.playbackRate).toBe(1.45)
  await vi.waitFor(async () => expect((await card(db)).speed).toBe(1.45))
})

test('il punto si salva a pausa, salto, uscita, chiusura e ogni 10 secondi', async () => {
  const { db, p, el, wrapper } = await watching()
  const at = (ms: number) => vi.waitFor(async () => expect(await saved(db)).toBe(ms))
  fakeVideo.tick(el, 3)
  p.toggle()
  await at(3000)
  p.seekBy(30_000)
  await at(33_000)
  p.toggle()
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
  fakeVideo.tick(el, 1)
  phone.hidden.forEach(f => f())
  await at(34_000)
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  p.toggle()
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
  fakeVideo.tick(el, 9)
  vi.advanceTimersByTime(9000)
  await settle(20)
  expect(await saved(db)).toBe(34_000)
  vi.advanceTimersByTime(1000)
  await at(43_000)
  fakeVideo.tick(el, 2)
  wrapper.unmount()
  await at(45_000)
})

test('chiuso uno e aperto un altro, ognuno tiene il suo punto', async () => {
  const { db, repo, el, wrapper } = await watching()
  const other = await putVideoRow(db, { id: 'w', fileName: 'w.mp4', lastPositionMs: 8000 })
  fakeVideo.tick(el, 25)
  wrapper.unmount()
  const second = await watch(repo, other)
  // il primo non parla più: un suo evento in ritardo non tocca nessuna scheda
  fakeVideo.tick(el, 5)
  el.dispatchEvent(new Event('pause'))
  fakeVideo.tick(second.el, 1)
  second.p.toggle()
  await vi.waitFor(async () => expect([await saved(db), await saved(db, 'w')]).toEqual([25_000, 9000]))
  expect(el.paused).toBe(true)
})

test('chiuso prima ancora di aprirsi: non parte e non scrive', async () => {
  const { db, repo } = await freshRepo()
  const { el, wrapper } = await watch(repo, await putVideoRow(db, { id: 'v', lastPositionMs: 12_000 }), false)
  wrapper.unmount()
  await settle(20)
  expect(el.src).toBe('')
  expect(await saved(db)).toBe(12_000)
})

test('uscendo dall\'app si ferma, e tornando resta fermo', async () => {
  const { p, el } = await watching()
  phone.hidden.forEach(f => f())
  expect(el.paused).toBe(true)
  phone.visible.forEach(f => f())
  await settle(20)
  expect([el.paused, p.playing.value]).toEqual([true, false])
})

test('fuori dall\'app il tasto delle cuffie non lo fa ripartire', async () => {
  const { p, el } = await watching()
  phone.hidden.forEach(f => f())
  phone.button.forEach(f => f())
  await settle(20)
  expect([el.paused, p.playing.value]).toEqual([true, false])
  phone.visible.forEach(f => f())
  phone.button.forEach(f => f())
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
})

test('se si esce mentre si sta aprendo, al ritorno è pronto ma fermo', async () => {
  fakeVideo.next = { silent: true }
  const { db, repo } = await freshRepo()
  const { p, el } = await watch(repo, await putVideoRow(db, { id: 'v' }), false)
  await vi.waitFor(() => expect(fakeVideo.opened).toHaveLength(1))
  phone.hidden.forEach(f => f())
  fakeVideo.load(el)
  await settle(20)
  expect([p.ready.value, el.paused]).toEqual([true, true])
})

test('un video che parte ferma l\'audio; un audio che riparte ferma il video', async () => {
  const { db, repo } = await freshRepo()
  await putAudioRow(db, { id: 'a' })
  const Sync = defineComponent(() => {
    usePlayerSync()
    return () => null
  })
  mount(Sync, { global: { provide: { [RepoKey as symbol]: repo } } })
  const player = usePlayer()
  await player.play(repo, 'a')
  await vi.waitFor(() => expect(player.playing.value).toBe(true))
  const { p, el } = await watch(repo, await putVideoRow(db, { id: 'v' }))
  await vi.waitFor(() => expect(player.playing.value).toBe(false))
  expect(fakePlayer.sent('pause')).toHaveLength(1)
  expect(el.paused).toBe(false)
  // dalla notifica
  fakePlayer.emit({ playing: true })
  await vi.waitFor(() => expect(p.playing.value).toBe(false))
  p.toggle()
  await vi.waitFor(() => expect(player.playing.value).toBe(false))
  // un audio già fermo non riceve niente
  p.toggle()
  p.toggle()
  await settle(20)
  expect(fakePlayer.sent('pause')).toHaveLength(2)
})

test('un audio zittito per un momento non riparte sopra il video', async () => {
  const { db, repo } = await freshRepo()
  await putAudioRow(db, { id: 'a' })
  mount(defineComponent(() => (usePlayerSync(), () => null)), { global: { provide: { [RepoKey as symbol]: repo } } })
  await usePlayer().play(repo, 'a')
  fakePlayer.emit({ playing: false, interrupted: true })
  await watch(repo, await putVideoRow(db, { id: 'v' }))
  await vi.waitFor(() => expect(fakePlayer.sent('pause')).toHaveLength(1))
})

test('cuffie staccate: si ferma; il tasto delle cuffie: ferma e riparte', async () => {
  const { p, el, wrapper } = await watching()
  phone.out.forEach(f => f())
  await vi.waitFor(() => expect(p.playing.value).toBe(false))
  // fermo resta fermo
  phone.out.forEach(f => f())
  expect(el.paused).toBe(true)
  phone.button.forEach(f => f())
  await vi.waitFor(() => expect(p.playing.value).toBe(true))
  phone.button.forEach(f => f())
  await vi.waitFor(() => expect(p.playing.value).toBe(false))
  wrapper.unmount()
  expect([phone.out, phone.button, phone.hidden.length]).toEqual([[], [], 1])
})

test('trascinando si vedono i punti in mezzo, senza accodarli', async () => {
  fakeVideo.next = { seeks: false }
  const { db, p, el } = await watching()
  p.scrub(10_000)
  p.scrub(20_000)
  p.scrub(30_000)
  p.scrub(40_000)
  expect(p.position.value).toBe(40_000)
  expect(fakeVideo.sought).toEqual([10])
  fakeVideo.land(el)
  expect(fakeVideo.sought).toEqual([10, 40])
  fakeVideo.land(el)
  // finché il dito non si alza non è un salto: niente si salva
  await settle(20)
  expect(await saved(db)).toBe(0)
  p.drop(41_000)
  expect(fakeVideo.sought).toEqual([10, 40, 41])
  await vi.waitFor(async () => expect(await saved(db)).toBe(41_000))
})

test('trascinando fino in fondo e tornando indietro il video va ancora', async () => {
  const { p, el } = await watching()
  p.scrub(60_000)
  await settle(5)
  // intanto il pulsante non cambia
  expect([p.playing.value, p.ended.value]).toEqual([true, false])
  p.scrub(30_000)
  p.drop(30_000)
  await settle(5)
  expect([el.paused, p.playing.value, el.currentTime]).toEqual([false, true, 30])
})

test('senza durata non si sa la fine, ma si salta e si riprende lo stesso', async () => {
  fakeVideo.next = { duration: Infinity }
  const { p, el } = await watching({ durationMs: null, lastPositionMs: 12_000 })
  expect([p.duration.value, el.currentTime]).toEqual([null, 12])
  p.seekBy(30_000)
  expect(el.currentTime).toBe(42)
})
