/**
 * Il lettore audio del browser (src/platform/webAudioPlayer.ts), che ha le stesse regole del servizio Android (spec Audio §7.5, §7.10, §8):
 * da dove si parte, quando si salva il punto, «Riascolta piano», il passaggio al prossimo, i file che non si aprono.
 * L'<audio> è finto: i suoi eventi li manda il test.
 */
import type { PlayerState, Track } from '../../src/platform/audioPlayer'
import { WebAudioPlayer } from '../../src/platform/webAudioPlayer'

vi.mock('../../src/platform/documentFiles', () => ({
  documentSource: vi.fn(async (fileName: string) => ({ url: `file/${fileName}`, data: async () => new Uint8Array() })),
}))

/** Un <audio> che non suona: il test dice quando il file è pronto, a che punto è, quando finisce o si rompe. */
class FakeAudio extends EventTarget {
  static all: FakeAudio[] = []
  src = ''
  currentTime = 0
  duration = NaN
  playbackRate = 1
  paused = true
  constructor() {
    super()
    FakeAudio.all.push(this)
  }
  play(): Promise<void> {
    this.paused = false
    return Promise.resolve()
  }
  pause(): void {
    this.paused = true
  }
  removeAttribute(): void {
    this.src = ''
  }
  load(): void {}
}

/** L'<audio> creato per ultimo. */
const el = () => FakeAudio.all.at(-1)!
/** Il file si apre: dura `seconds`. */
const opens = (seconds: number) => {
  el().duration = seconds
  el().dispatchEvent(new Event('loadedmetadata'))
}
const breaks = () => el().dispatchEvent(new Event('error'))
const finishes = () => {
  el().currentTime = el().duration
  el().dispatchEvent(new Event('ended'))
}
/** Passano `seconds` secondi di orologio: l'audio, se suona, avanza alla sua velocità. */
const pass = (seconds: number) => {
  if (!el().paused) el().currentTime += seconds * el().playbackRate
  vi.advanceTimersByTime(seconds * 1000)
  el().dispatchEvent(new Event('timeupdate'))
}
/** Lascia arrivare le risposte già pronte (l'indirizzo del file). */
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

const track = (id: string, over: Partial<Track> = {}): Track => ({ id, fileName: `${id}.mp3`, title: id, reserved: false, speed: 1, positionMs: 0, durationMs: 60_000, ...over })
const queue = [track('a', { positionMs: 10_000 }), track('b', { positionMs: 20_000, speed: 1.5 }), track('c')]

let player: WebAudioPlayer
let states: PlayerState[]
const last = () => states.at(-1)!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.stubGlobal('Audio', FakeAudio)
  localStorage.clear()
  FakeAudio.all = []
  states = []
  player = new WebAudioPlayer()
  player.onState(s => states.push(s))
})
afterEach(async () => {
  await player.close()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** `id` caricato e pronto, che suona. */
async function playing(id: string, q = queue): Promise<void> {
  await player.play(q, id)
  opens(60)
}

test('parte dal punto salvato, se c\'è, altrimenti da quello della scheda', async () => {
  await playing('a')
  expect(el().src).toBe('file/a.mp3')
  expect(el().currentTime).toBe(10)
  expect(el().paused).toBe(false)
  expect(last()).toMatchObject({ id: 'a', playing: true, positionMs: 10_000, durationMs: 60_000, speed: 1, slow: false, ended: false })
  pass(7)
  await player.close()
  // la scheda dice ancora 10: vince il punto salvato dal lettore
  await playing('a')
  expect(el().currentTime).toBe(17)
})

test('un file che non si apre non salva niente', async () => {
  await player.play(queue, 'a')
  await player.pause()
  breaks()
  expect(await player.savedPositions()).toEqual({})
})

test('salva ogni 5 secondi, e subito a ogni pausa e salto', async () => {
  await playing('a')
  pass(4)
  expect(JSON.parse(localStorage.getItem('audio-positions') ?? '{}')).toEqual({})
  pass(1)
  // il timer scatta prima che il punto finto si legga di nuovo: 10 + 4 + 1
  expect(JSON.parse(localStorage.getItem('audio-positions')!)).toEqual({ a: 15_000 })
  pass(2)
  await player.pause()
  expect(JSON.parse(localStorage.getItem('audio-positions')!)).toEqual({ a: 17_000 })
  await player.seek(30_000)
  expect(JSON.parse(localStorage.getItem('audio-positions')!)).toEqual({ a: 30_000 })
  expect(last()).toMatchObject({ playing: false, positionMs: 30_000 })
})

test('savedPositions salva prima il punto di quello che suona', async () => {
  await playing('a')
  pass(2)
  expect(await player.savedPositions()).toEqual({ a: 12_000 })
})

test('riascolta piano: 2 secondi indietro a 0,5×, poi la velocità di prima', async () => {
  await playing('b')
  expect(el().playbackRate).toBe(1.5)
  await player.replaySlow()
  expect(el()).toMatchObject({ currentTime: 18, playbackRate: 0.5 })
  expect(last()).toMatchObject({ slow: true, speed: 1.5, positionMs: 18_000 })
  pass(3)
  expect(el().playbackRate).toBe(0.5)
  pass(1)
  expect(el().playbackRate).toBe(1.5)
  expect(last()).toMatchObject({ slow: false, speed: 1.5, positionMs: 20_000 })
})

test('premuto due volte torna normale al primo punto', async () => {
  await playing('b')
  await player.replaySlow()
  pass(2)
  await player.replaySlow()
  expect(el().currentTime).toBe(17)
  pass(4)
  expect(el()).toMatchObject({ currentTime: 19, playbackRate: 0.5 })
  pass(2)
  expect(el()).toMatchObject({ currentTime: 20, playbackRate: 1.5 })
})

test('riascolta piano da fermo fa ripartire, e in pausa resta lento', async () => {
  await playing('a')
  await player.pause()
  await player.replaySlow()
  expect(el()).toMatchObject({ paused: false, currentTime: 8 })
  await player.pause()
  expect(last()).toMatchObject({ playing: false, slow: true })
  await player.resume()
  expect(el()).toMatchObject({ paused: false, playbackRate: 0.5 })
})

test('un salto, una velocità scelta o un altro audio tolgono il piano', async () => {
  await playing('a')
  await player.replaySlow()
  await player.seek(1000)
  expect(last().slow).toBe(false)
  expect(el().playbackRate).toBe(1)
  await player.replaySlow()
  await player.setSpeed(1.25)
  expect(last()).toMatchObject({ slow: false, speed: 1.25 })
  expect(el().playbackRate).toBe(1.25)
  await player.replaySlow()
  await player.skip(1)
  opens(60)
  expect(last()).toMatchObject({ id: 'b', slow: false, speed: 1.5 })
  expect(el().playbackRate).toBe(1.5)
})

test('alla fine passa al prossimo, dal suo punto e con la sua velocità', async () => {
  await playing('a')
  finishes()
  await flush()
  opens(60)
  expect(last()).toMatchObject({ id: 'b', playing: true, positionMs: 20_000, speed: 1.5 })
  expect(el().currentTime).toBe(20)
  // quello finito ricomincia dall'inizio la prossima volta
  expect((await player.savedPositions()).a).toBe(0)
})

test('dopo l\'ultimo resta in fondo: riascolta piano fa risentire la fine, riprendi ricomincia', async () => {
  await playing('c')
  finishes()
  await flush()
  expect(last()).toMatchObject({ id: 'c', playing: false, ended: true, positionMs: 60_000 })
  expect(await player.savedPositions()).toEqual({ c: 0 })
  await player.replaySlow()
  expect(last()).toMatchObject({ playing: true, ended: false, slow: true, positionMs: 58_000 })
  finishes()
  expect(last()).toMatchObject({ ended: true, slow: false })
  await player.resume()
  expect(el()).toMatchObject({ currentTime: 0, paused: false })
  expect(last()).toMatchObject({ playing: true, ended: false, positionMs: 0 })
})

test('un audio già in coda e poi lasciato riparte da dov\'era, anche se il punto salvato è stato dimenticato', async () => {
  await playing('a')
  pass(5)
  await player.skip(1)
  opens(60)
  await player.forget(await player.savedPositions())
  await player.skip(-1)
  opens(60)
  expect(el().currentTime).toBe(15)
})

test('passando salta chi non si apre, nella stessa direzione', async () => {
  await playing('a')
  await player.skip(1)
  breaks()
  await flush()
  opens(60)
  expect(last()).toMatchObject({ id: 'c', playing: true, failed: false })
  await player.skip(-1)
  breaks()
  await flush()
  opens(60)
  expect(last().id).toBe('a')
})

test('se passando non se ne apre nessuno, l\'audio si chiude e lo dice', async () => {
  await playing('b')
  await player.skip(1)
  breaks()
  await flush()
  expect(last()).toMatchObject({ id: null, playing: false, failed: true })
})

test('toccato nell\'elenco e non si apre: si chiude, senza passare ad altro', async () => {
  await player.play(queue, 'a')
  breaks()
  await flush()
  expect(FakeAudio.all).toHaveLength(1)
  expect(last()).toMatchObject({ id: null, failed: true })
})

test('un file che si rompe mentre suona si chiude tenendo il punto', async () => {
  await playing('a')
  pass(3)
  breaks()
  expect(last()).toMatchObject({ id: null, failed: true })
  expect(await player.savedPositions()).toEqual({ a: 13_000 })
})

test('precedente sul primo e prossimo sull\'ultimo non fanno niente, e non perdono il punto', async () => {
  await playing('a')
  await player.skip(-1)
  expect(el()).toMatchObject({ src: 'file/a.mp3', currentTime: 10 })
  await playing('c')
  pass(2)
  await player.skip(1)
  expect(el()).toMatchObject({ src: 'file/c.mp3', currentTime: 2 })
})

test('due audio chiesti uno dopo l\'altro in fretta: suona solo il secondo', async () => {
  const first = player.play(queue, 'a')
  await player.play(queue, 'c')
  await first
  expect(FakeAudio.all.filter(a => !a.paused)).toHaveLength(1)
  opens(60)
  expect(el().src).toBe('file/c.mp3')
  expect(last().id).toBe('c')
})

test('setQueue cambia ordine e titoli, ma non il punto né la velocità di quello che suona', async () => {
  await playing('a')
  await player.setSpeed(1.25)
  pass(4)
  await player.setQueue([track('c'), track('a', { speed: 1, positionMs: 0 }), track('nuovo')])
  expect(el()).toMatchObject({ src: 'file/a.mp3', currentTime: 15, playbackRate: 1.25, paused: false })
  await player.skip(1)
  expect(el().src).toBe('file/nuovo.mp3')
})

test('una coda senza l\'audio caricato si ignora', async () => {
  await playing('a')
  await player.setQueue([track('x')])
  await player.skip(1)
  expect(el().src).toBe('file/b.mp3')
})

test('forget cancella solo se il valore è ancora quello letto', async () => {
  await playing('a')
  const read = await player.savedPositions()
  pass(3)
  await player.pause()
  await player.forget(read)
  expect(await player.savedPositions()).toEqual({ a: 13_000 })
  await player.close()
  await player.forget({ a: 13_000 })
  expect(await player.savedPositions()).toEqual({})
})

test('ogni stato ha un numero più grande di quello prima', async () => {
  await playing('a')
  await player.pause()
  await player.resume()
  await player.close()
  const seqs = states.map(s => s.seq)
  expect(seqs).toEqual([...seqs].sort((x, y) => x - y))
  expect(new Set(seqs).size).toBe(seqs.length)
  expect((await player.state()).seq).toBeGreaterThan(seqs.at(-1)!)
})

test('la durata di un file: in millisecondi, null se non si sa, un rifiuto se non si apre', async () => {
  const known = player.duration('x.mp3')
  await flush()
  opens(1128.4)
  expect(await known).toBe(1_128_400)
  const unknown = player.duration('x.ogg')
  await flush()
  opens(Infinity)
  expect(await unknown).toBeNull()
  const refused = player.duration('x.wma')
  await flush()
  breaks()
  await expect(refused).rejects.toThrow('Questo audio non si può riprodurre.')
})

test('un file che non dice la durata suona lo stesso', async () => {
  await player.play([track('a', { durationMs: null })], 'a')
  opens(Infinity)
  expect(last()).toMatchObject({ playing: true, durationMs: null, positionMs: 0 })
})
