/**
 * I conti e le frasi dei video (src/core/video.ts): se un video è largo, il fotogramma dell'anteprima, il punto da cui si riparte,
 * lo spazio che serve all'import e come si scrive, i nomi di partenza e l'estensione del file copiato.
 */
import { frameAt, isWide, noRoomText, sizeLabel, startAt, videoExtension, videoNames, VideoRefusedError } from '../../src/core/video'

test('è largo solo un video più largo che alto', () => {
  expect(isWide(1920, 1080)).toBe(true)
  expect(isWide(1080, 1920)).toBe(false)
  expect(isWide(720, 720)).toBe(false)
})

test('l\'anteprima è a un secondo, o a metà di un video cortissimo, o all\'inizio se la durata non si sa', () => {
  expect([frameAt(60), frameAt(1), frameAt(NaN), frameAt(Infinity)]).toEqual([1, 0.5, 0, 0])
})

test('si riparte dal punto salvato, ma dall\'inizio se è alla fine o oltre', () => {
  expect([startAt(5000, 60_000), startAt(59_500, 60_000), startAt(90_000, 60_000), startAt(5000, null)]).toEqual([5000, 0, 0, 5000])
})

test('una dimensione si scrive in GB con un decimale, o in MB interi', () => {
  expect([sizeLabel(1_750_000_000, 'up'), sizeLabel(2_000_000_000, 'up'), sizeLabel(899_600_000, 'up'), sizeLabel(300, 'down')]).toEqual(['1,8 GB', '2 GB', '900 MB', '1 MB'])
  expect(sizeLabel(2_190_000_000, 'down')).toBe('2,1 GB')
  // mai «1000 MB»
  expect(sizeLabel(999_999_999, 'up')).toBe('1 GB')
  expect(sizeLabel(999_999_999, 'down')).toBe('999 MB')
})

test('lo spazio conta tutti i video e i 200 MB che restano sempre liberi', () => {
  expect(noRoomText([1_600_000_000], 900_000_000)).toBe('Spazio insufficiente: servono 1,8 GB, liberi 900 MB.')
  expect(noRoomText([1e9, 1e9], 2.1e9)).toBe('Spazio insufficiente: servono 2,2 GB, liberi 2,1 GB.')
  expect(noRoomText([1e9], 1.2e9)).toBeNull()
  // una dimensione che non si sa non blocca: ci pensa la copia
  expect(noRoomText([null], 300_000_000)).toBeNull()
})

test('i nomi di partenza sono quelli dei file, o la data se sono solo un numero', () => {
  expect(videoNames(['Lezione.MP4', '1000001781.mp4'], new Date(2026, 11, 25, 10, 30))).toEqual(['Lezione', 'Video 25 dic, 10:30'])
})

test('l\'estensione è quella del file, ripulita', () => {
  expect([videoExtension('Lezione.MP4'), videoExtension('a.m/k v'), videoExtension('senza')]).toEqual(['mp4', 'mkv', 'video'])
})

test('un video rifiutato ha già il messaggio per l\'utente', () => {
  expect(new VideoRefusedError().message).toBe('Questo video non si può riprodurre.')
})
