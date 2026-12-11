/**
 * Le note nel repository (spec note-categorie-icone §7.3, §7.5, §8): titolo, categoria e "riservata".
 * L'elenco non porta mai il testo di una nota riservata; la nota intera si legge una alla volta, con getNote.
 */
import type { NewNote } from '../../src/db/repo'
import { freshRepo } from './helpers'

/** Una nota nuova come la compila il pannello: di base senza titolo, con il testo 'Testo', senza categoria e non riservata. */
const note = (over: Partial<NewNote> = {}): NewNote => ({ title: '', text: 'Testo', categoryId: null, reserved: false, ...over })

test("l'elenco non contiene mai il testo di una nota riservata", async () => {
  const clock = { now: new Date(2026, 11, 9, 9).getTime() }
  const { repo } = await freshRepo(() => new Date(clock.now))
  const wifi = await repo.addNote(note({ title: 'Wi-Fi casa', text: 'password123', reserved: true }))
  clock.now += 60_000
  await repo.addNote(note({ text: 'Comprare il latte' }))
  const list = await repo.notes()
  expect(list.map(n => [n.title, n.preview])).toEqual([['', 'Comprare il latte'], ['Wi-Fi casa', '']])
  expect(JSON.stringify(list)).not.toContain('password123')
  // la nota intera si legge solo chiedendola per id (dopo impronta o PIN, nell'interfaccia)
  expect((await repo.getNote(wifi.id))?.text).toBe('password123')
})

test('titolo, categoria e riservata si salvano e si modificano', async () => {
  const { repo } = await freshRepo()
  const pensieri = await repo.addCategory({ name: 'Pensieri', kind: 'note', colorIndex: 5, shape: 'star' })
  const n = await repo.addNote(note({ title: 'Idea', categoryId: pensieri.id }))
  expect(n).toMatchObject({ title: 'Idea', categoryId: pensieri.id, reserved: false })
  await repo.updateNote(n.id, note({ title: 'Idea per la tesina', text: 'Partire dalle fonti', categoryId: null, reserved: true }))
  expect(await repo.getNote(n.id)).toMatchObject({ title: 'Idea per la tesina', text: 'Partire dalle fonti', categoryId: null, reserved: true })
})

test('una nota eliminata non si legge con getNote', async () => {
  const { repo } = await freshRepo()
  const n = await repo.addNote(note())
  await repo.deleteNote(n.id)
  expect(await repo.getNote(n.id)).toBeUndefined()
})
