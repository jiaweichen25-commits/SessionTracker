/**
 * I valori di partenza dei dati scritti da una versione più vecchia dell'app (src/core/upgrade.ts).
 * Qui si controlla upgradeDocument, che serve ai backup fatti prima che esistessero i PDF.
 */
import { upgradeDocument } from '../../src/core/upgrade'

test('upgradeDocument mette i valori di partenza che mancano', () => {
  expect(upgradeDocument({ id: 'd1', name: 'Reti', fileName: 'd1.pdf' })).toMatchObject({
    kind: 'pdf',
    size: 0,
    pageCount: 0,
    lastPage: 1,
    categoryId: null,
  })
})

test('upgradeDocument non tocca i campi già presenti', () => {
  expect(upgradeDocument({ id: 'd1', lastPage: 7, pageCount: 32 })).toMatchObject({ lastPage: 7, pageCount: 32 })
})
