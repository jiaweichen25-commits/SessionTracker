/**
 * I conti sugli audio (spec Audio §7.4, §7.5, §7.10): durate scritte e lette, velocità, punto calcolato tra due eventi del lettore,
 * «Riascolta piano», la playlist di un audio e l'estensione del file copiato.
 */
import { audioExtension, clampSpeed, clock, nextSpeed, playlistOf, positionAt, speedLabel, spokenTime, startReplay } from '../../src/core/audio'
import { audioRow } from '../db/helpers'

test('la durata scritta: minuti e secondi, con le ore solo se servono', () => {
  expect([0, 59_999, 1_128_000, 3_725_000].map(clock)).toEqual(['0:00', '0:59', '18:48', '1:02:05'])
})

test('la durata a parole, per lo screen reader', () => {
  expect(spokenTime(0)).toBe('0 secondi')
  expect(spokenTime(1000)).toBe('1 secondo')
  expect(spokenTime(300_000)).toBe('5 minuti')
  expect(spokenTime(320_000)).toBe('5 minuti e 20 secondi')
  expect(spokenTime(61_000)).toBe('1 minuto e 1 secondo')
  expect(spokenTime(3_725_000)).toBe('1 ora, 2 minuti e 5 secondi')
})

test('la velocità scritta, con la virgola', () => {
  expect([1, 1.25, 1.5, 2, 0.55].map(speedLabel)).toEqual(['1×', '1,25×', '1,5×', '2×', '0,55×'])
})

test('il giro delle velocità, anche da una intermedia', () => {
  expect([1, 1.5, 2, 0.5, 1.25, 0.75].map(nextSpeed)).toEqual([1.5, 2, 0.5, 1, 1.5, 1])
})

test('la velocità resta nei limiti e a passi di 0,05', () => {
  expect([0.1, 1.2345, 1.149, 9].map(clampSpeed)).toEqual([0.5, 1.25, 1.15, 2])
})

const base = { playing: true, positionMs: 10_000, at: 1000, durationMs: 60_000, speed: 1.5, slow: false }

test('mentre suona il punto avanza con la velocità scelta', () => {
  expect(positionAt(base, 3000)).toBe(13_000)
})

test('mentre va piano il punto avanza a 0,5, non alla velocità scelta', () => {
  expect(positionAt({ ...base, slow: true }, 3000)).toBe(11_000)
})

test('in pausa il punto sta fermo', () => {
  expect(positionAt({ ...base, playing: false }, 3000)).toBe(10_000)
})

test('il punto non va mai oltre la fine, e senza durata avanza e basta', () => {
  expect(positionAt(base, 999_000)).toBe(60_000)
  expect(positionAt({ ...base, durationMs: null }, 3000)).toBe(13_000)
})

test('se l\'orologio del telefono torna indietro il punto non torna indietro', () => {
  expect(positionAt(base, 0)).toBe(10_000)
})

test('riascolta piano torna indietro di 2 secondi, fino al punto in cui si era', () => {
  expect(startReplay(10_000, null)).toEqual({ positionMs: 8000, slowUntil: 10_000 })
})

test('premuto ancora torna più indietro, ma torna normale al primo punto', () => {
  expect(startReplay(9000, 10_000)).toEqual({ positionMs: 7000, slowUntil: 10_000 })
})

test('nei primi 2 secondi riascolta piano torna all\'inizio', () => {
  expect(startReplay(1200, null)).toEqual({ positionMs: 0, slowUntil: 1200 })
})

test('la playlist: gli audio della stessa categoria, nell\'ordine dell\'elenco, senza i file mancanti', () => {
  const docs = [
    audioRow({ id: 'a', categoryId: 'ing', fileName: 'a.mp3' }),
    audioRow({ id: 'reti', categoryId: 'net', fileName: 'r.mp3' }),
    audioRow({ id: 'b', categoryId: 'ing', fileName: 'b.mp3' }),
    audioRow({ id: 'mancante', categoryId: 'ing', fileName: 'm.mp3' }),
    audioRow({ id: 'c', categoryId: 'ing', fileName: 'c.mp3' }),
  ]
  const files = new Set(['a.mp3', 'r.mp3', 'b.mp3', 'c.mp3'])
  expect(playlistOf(docs, 'b', files).map(d => d.id)).toEqual(['a', 'b', 'c'])
  // file non ancora letti: si tengono tutti
  expect(playlistOf(docs, 'b', null).map(d => d.id)).toEqual(['a', 'b', 'mancante', 'c'])
  // quello chiesto c'è sempre, anche se il suo file non si trova: sarà il lettore a dire che non si apre
  expect(playlistOf(docs, 'mancante', files).map(d => d.id)).toEqual(['a', 'b', 'mancante', 'c'])
})

test('senza categoria un audio è da solo, e uno che non c\'è non ha playlist', () => {
  const docs = [audioRow({ id: 'x' }), audioRow({ id: 'y' })]
  expect(playlistOf(docs, 'x', null).map(d => d.id)).toEqual(['x'])
  expect(playlistOf(docs, 'z', null)).toEqual([])
})

test('la playlist non mescola normali e riservati', () => {
  const doc = (id: string, reserved: boolean, categoryId: string | null = 'c1') => audioRow({ id, fileName: `${id}.mp3`, categoryId, reserved })
  const docs = [doc('a', false), doc('R', true), doc('b', false), doc('R2', true), doc('solo', true, null)]
  expect(playlistOf(docs, 'a', null).map(d => d.id)).toEqual(['a', 'b'])
  expect(playlistOf(docs, 'R', null).map(d => d.id)).toEqual(['R', 'R2'])
  expect(playlistOf(docs, 'solo', null).map(d => d.id)).toEqual(['solo'])
})

test('l\'estensione del file copiato è sempre di sole lettere minuscole e cifre (Review Focus 5)', () => {
  expect(['x.mp3', 'lezione.M4A', 'audio', 'x.mp3?a=1', '.ogg', 'a.b.opus', 'nota.', 'x.verylongextension'].map(audioExtension)).toEqual([
    'mp3', 'm4a', 'audio', 'mp3a1', 'ogg', 'opus', 'audio', 'verylong',
  ])
})
