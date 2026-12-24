/**
 * Quello che i vari import dicono all'utente (src/core/importText.ts), per gli audio: il nome di partenza di una scheda e la frase che chiude
 * un import di più file. Le stesse regole per le immagini si controllano in imageFile.test.ts.
 */
import { startNames, summary } from '../../src/core/importText'

const at = new Date(2026, 11, 24, 0, 22)

test.each([
  [8, [], '8 audio importati.'],
  [1, [], '1 audio importato.'],
  [7, ['x.wma'], '7 audio importati, 1 no: «x.wma».'],
  [0, ['a', 'b'], 'Nessun audio importato, 2 no: «a» e un altro.'],
  [2, ['a', 'b', 'c'], '2 audio importati, 3 no: «a» e altri 2.'],
])('la frase finale con %i entrati e %j rifiutati', (imported, refused, frase) => {
  expect(summary(imported, refused, 'audio')).toBe(frase)
})

test('il nome è quello del file; un numero diventa la data dell\'import', () => {
  const strip = /\.[a-z0-9]{1,8}$/i
  expect(startNames(['1000001781', 'podcast_completo.mp3'], at, 'Audio', strip)).toEqual(['Audio 24 dic, 0:22', 'podcast_completo'])
  expect(startNames(['lezione.M4A', 'audio', '.mp3', '1.ogg', '2.ogg'], at, 'Audio', strip)).toEqual(['lezione', 'audio', 'Audio', 'Audio 24 dic, 0:22', 'Audio 24 dic, 0:22 (2)'])
})
