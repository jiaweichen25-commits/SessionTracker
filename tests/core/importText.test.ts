/**
 * Quello che i vari import dicono all'utente (src/core/importText.ts), per gli audio: il nome di partenza di una scheda e la frase che chiude
 * un import di più file. Le stesse regole per le immagini si controllano in imageFile.test.ts.
 */
import { startNames, stoppedText, summary, uncheckedText } from '../../src/core/importText'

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

test('la frase finale dei video è al maschile', () => {
  expect(summary(2, ['a.avi'], 'video')).toBe('2 video importati, 1 no: «a.avi».')
  expect(summary(1, [], 'video')).toBe('1 video importato.')
  expect(summary(0, ['a', 'b'], 'video')).toBe('Nessun video importato, 2 no: «a» e un altro.')
})

test('un import fermato a metà nomina quelli che mancano', () => {
  expect(stoppedText('Importazione annullata.', 1, 3, ['Esercizio 1', 'x'])).toBe('Importazione annullata. 1 di 3 importati, mancano «Esercizio 1» e un altro.')
  expect(stoppedText('Spazio insufficiente.', 2, 3, ['A'])).toBe('Spazio insufficiente. 2 di 3 importati, manca «A».')
  // non è entrato niente: non c'è nessun elenco da fare
  expect(stoppedText('Importazione annullata.', 0, 3, ['A', 'B', 'C'])).toBe('Importazione annullata.')
})

test('i video non controllati si nominano, prima di cancellare gli originali', () => {
  expect(uncheckedText(['A', 'B', 'C'])).toBe('Da aprire prima di cancellare gli originali: «A» e altri 2.')
  expect(uncheckedText(['A'])).toBe('Da aprire prima di cancellare l\'originale: «A».')
})
