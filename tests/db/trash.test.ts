/**
 * Controlla Archivio, Cestino e Note sul database: quali giornate vanno in Archivio e il loro riepilogo;
 * il Cestino con ordine, ripristino, svuotamento dopo 30 giorni ed eliminazione per sempre;
 * la pulizia automatica dell'Archivio; le note in ordine, con modifica ed eliminazione con Annulla.
 */
import { freshRepo, putEntry, putTask } from './helpers'

// un giorno in millisecondi
const DAY = 86_400_000
// l'ora fissa dei test (9 dicembre 2026, 10:00) in millisecondi; alcuni test spostano l'orologio attorno a questa
const NOW = new Date(2026, 11, 9, 10).getTime()

test('archivio: le giornate più vecchie delle tre tab, dalla più recente', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  // le tab mostrano 7, 8 e 9 dicembre: il 7 resta fuori dall'Archivio, l'1 e il 5 no
  for (const date of ['2026-12-01', '2026-12-05', '2026-12-07']) await putEntry(db, A, date, { done: true, doneAt: 1 })
  expect(await repo.archiveDays()).toEqual(['2026-12-05', '2026-12-01'])
})

test('cestino: task e note eliminate dalla più recente; il ripristino rimette anche le voci', async () => {
  // orologio che il test può spostare: si parte da due ore prima di NOW
  const clock = { now: NOW - 2 * 3_600_000 }
  const { db, repo } = await freshRepo(() => new Date(clock.now))
  const A = await putTask(db, 'Relazione di laboratorio')
  await putEntry(db, A, '2026-12-09')
  const note = await repo.addNote({ title: '', text: 'Ricordarsi di chiedere al prof la data della verifica di storia', categoryId: null, reserved: false })
  // la task è eliminata due ore prima di NOW, la nota un'ora prima: la nota è la più recente
  await repo.deleteTask(A.id, '2026-12-09')
  clock.now = NOW - 3_600_000
  await repo.deleteNote(note.id)

  const items = await repo.trash()
  // il testo della nota è tagliato a 40 caratteri, con "…"
  expect(items.map(i => [i.kind, i.label])).toEqual([
    ['note', 'Ricordarsi di chiedere al prof la data d…'],
    ['task', 'Relazione di laboratorio'],
  ])
  // ripristinare la task rimette anche la sua voce di oggi, eliminata insieme a lei
  await repo.restore(items[1])
  expect((await repo.dayEntries('2026-12-09')).map(v => v.task.title)).toEqual(['Relazione di laboratorio'])
  expect((await repo.trash()).map(i => i.kind)).toEqual(['note'])
  expect(await db.tasks.get(A.id)).toMatchObject({ deletedAt: null })
})

test('dopo 30 giorni il cestino si svuota da solo', async () => {
  // 'Vecchia' finisce nel Cestino 31 giorni prima di NOW, 'Recente' 29 giorni prima; poi l'orologio torna a NOW
  const clock = { now: NOW - 31 * DAY }
  const { db, repo } = await freshRepo(() => new Date(clock.now))
  const old = await repo.addTask({ title: 'Vecchia', categoryId: null, due: null, important: false }, 'later')
  await repo.deleteTask(old.id, null)
  clock.now = NOW - 29 * DAY
  const recent = await repo.addTask({ title: 'Recente', categoryId: null, due: null, important: false }, 'later')
  await repo.deleteTask(recent.id, null)
  clock.now = NOW
  // purgeTrash elimina per sempre solo ciò che è nel Cestino da più di 30 giorni
  expect(await repo.purgeTrash()).toEqual({ count: 1, fileNames: [] })
  expect(await db.tasks.get(old.id)).toBeUndefined()
  expect((await repo.trash()).map(i => i.label)).toEqual(['Recente'])
})

test('elimina per sempre toglie la task e tutte le sue voci', async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  // una voce fatta l'1 dicembre e una da fare oggi
  await putEntry(db, A, '2026-12-01', { done: true, doneAt: 1 })
  await putEntry(db, A, '2026-12-09')
  await repo.deleteTask(A.id, '2026-12-09')
  // elimina per sempre: via la task e anche la voce dell'1, che il semplice Elimina lascia al suo posto
  await repo.deleteForever((await repo.trash())[0])
  expect(await db.tasks.get(A.id)).toBeUndefined()
  expect(await db.entries.where('taskId').equals(A.id).count()).toBe(0)
})

test("pulizia automatica dell'archivio: spenta di default, poi le giornate di oltre un mese finiscono nel cestino", async () => {
  const { db, repo } = await freshRepo()
  const A = await putTask(db, 'A')
  // un mese prima di oggi è il 9 novembre: il 7 è più vecchio, il 9 no
  await putEntry(db, A, '2026-11-07', { done: true, doneAt: 1 })
  await putEntry(db, A, '2026-11-09', { done: true, doneAt: 1 })
  // spenta di default: non tocca nulla
  expect(await repo.applyArchiveAutoClean()).toBe(0)
  // '1m' = un mese
  await repo.setSetting('archiveAutoClean', '1m')
  expect(await repo.applyArchiveAutoClean()).toBe(1)
  expect(await repo.archiveDays()).toEqual(['2026-11-09'])
  // nel Cestino il 7 novembre compare come giornata intera, che si può ripristinare
  expect(await repo.trash()).toEqual([{ kind: 'day', id: '2026-11-07', label: 'Giornata di sabato 7 novembre', deletedAt: NOW }])
  await repo.restore((await repo.trash())[0])
  expect(await repo.archiveDays()).toEqual(['2026-11-09', '2026-11-07'])
})

test('note: dalla più recente, modifica, elimina con annulla', async () => {
  // la prima nota nasce un minuto prima della seconda
  const clock = { now: NOW - 60_000 }
  const { repo } = await freshRepo(() => new Date(clock.now))
  const first = await repo.addNote({ title: '', text: 'Prima', categoryId: null, reserved: false })
  clock.now = NOW
  await repo.addNote({ title: '', text: 'Seconda', categoryId: null, reserved: false })
  await repo.updateNote(first.id, { title: '', text: 'Prima, corretta', categoryId: null, reserved: false })
  expect((await repo.notes()).map(n => n.preview)).toEqual(['Seconda', 'Prima, corretta'])
  const undo = await repo.deleteNote(first.id)
  expect((await repo.notes()).map(n => n.preview)).toEqual(['Seconda'])
  await undo()
  expect((await repo.notes()).map(n => n.preview)).toEqual(['Seconda', 'Prima, corretta'])
})

test('Cestino: etichetta delle note con titolo, senza titolo e riservate (Review Focus 5)', async () => {
  const { repo } = await freshRepo()
  const notes = [
    await repo.addNote({ title: 'Idea', text: 'Un testo qualsiasi', categoryId: null, reserved: false }),
    await repo.addNote({ title: '', text: 'x'.repeat(50), categoryId: null, reserved: false }),
    await repo.addNote({ title: 'Wi-Fi casa', text: 'password123', categoryId: null, reserved: true }),
    // riservata senza titolo: può arrivare solo da dati incoerenti (un backup modificato a mano)
    await repo.addNote({ title: '', text: 'pin 4321', categoryId: null, reserved: true }),
  ]
  for (const n of notes) await repo.deleteNote(n.id)
  const labels = (await repo.trash()).map(i => i.label).sort()
  expect(labels).toEqual(['Idea', 'Nota riservata', 'Wi-Fi casa', `${'x'.repeat(40)}…`].sort())
})

test('archivio: riepilogo dei giorni con fatte e non fatte, in una sola lettura', async () => {
  const { db, repo } = await freshRepo()
  const [A, B, C, D] = await Promise.all(['A', 'B', 'C', 'D'].map(t => putTask(db, t)))
  // una task eliminata: le sue voci non contano
  const gone = await putTask(db, 'Eliminata', { deletedAt: 5 })
  // il 5: tre fatte, una da fare, più la voce della task eliminata
  for (const t of [A, B, C]) await putEntry(db, t, '2026-12-05', { done: true, doneAt: 1 })
  await putEntry(db, D, '2026-12-05')
  await putEntry(db, gone, '2026-12-05')
  await putEntry(db, A, '2026-12-01', { done: true, doneAt: 1 })
  // il 7 è ancora nelle tab, quindi non è in Archivio
  await putEntry(db, A, '2026-12-07')
  expect(await repo.archiveSummary()).toEqual([
    { date: '2026-12-05', done: 3, open: 1 },
    { date: '2026-12-01', done: 1, open: 0 },
  ])
  // le stesse giornate, nello stesso ordine, di archiveDays
  expect((await repo.archiveSummary()).map(d => d.date)).toEqual(await repo.archiveDays())
})

test('una giornata ripristinata dal Cestino non ci torna al riavvio successivo', async () => {
  const { db, repo } = await freshRepo()
  await repo.setSetting('archiveAutoClean', '1m')
  await putEntry(db, await putTask(db, 'Vecchia'), '2026-10-01', { done: true, doneAt: 1 })
  expect(await repo.applyArchiveAutoClean()).toBe(1)
  const [day] = await repo.trash()
  await repo.restore(day)
  // il prossimo avvio rifà la pulizia: la giornata ripristinata deve restare fuori dal Cestino
  expect(await repo.applyArchiveAutoClean()).toBe(0)
  expect(await repo.trash()).toEqual([])
  expect(await repo.archiveDays()).toEqual(['2026-10-01'])
})

test('eliminando per sempre una giornata spariscono anche le task rimaste senza voci', async () => {
  const { db, repo } = await freshRepo()
  await repo.setSetting('archiveAutoClean', '1m')
  const only = await putTask(db, 'Solo quel giorno')
  const later = await putTask(db, 'Anche oggi')
  await putEntry(db, only, '2026-10-01', { done: true, doneAt: 1 })
  await putEntry(db, later, '2026-10-01')
  await putEntry(db, later, '2026-12-09', { since: '2026-10-01' })
  await repo.applyArchiveAutoClean()
  await repo.deleteForever((await repo.trash())[0])
  const titles = (await db.tasks.toArray()).map(t => t.title)
  expect(titles).toEqual(['Anche oggi'])
})

test('una task eliminata in un giorno passato, se ripristinata, torna anche in oggi', async () => {
  const { db, repo } = await freshRepo()
  const task = await putTask(db, 'Relazione')
  await putEntry(db, task, '2026-12-07')
  await repo.addTask({ title: 'Già oggi', categoryId: null, due: null, important: false }, { day: '2026-12-09' })
  await repo.deleteTask(task.id, '2026-12-07')
  await repo.restore((await repo.trash())[0])
  const today = await repo.dayEntries('2026-12-09')
  expect(today.map(v => v.task.title)).toEqual(['Già oggi', 'Relazione'])
  expect(today[1]).toMatchObject({ done: false, since: '2026-12-07' })
  // ripristinarla non crea doppioni se oggi c'è già
  expect((await repo.dayEntries('2026-12-07')).map(v => v.task.title)).toEqual(['Relazione'])
})

test('dopo una lunga assenza, con la pulizia accesa, le task non finite arrivano lo stesso a oggi', async () => {
  const { db, repo } = await freshRepo()
  await repo.setSetting('archiveAutoClean', '1m')
  await putEntry(db, await putTask(db, 'Non finita'), '2026-10-01')
  const { bootstrap } = await import('../../src/ui/bootstrap')
  await bootstrap(repo)
  expect((await repo.dayEntries('2026-12-09')).map(v => v.task.title)).toEqual(['Non finita'])
})
