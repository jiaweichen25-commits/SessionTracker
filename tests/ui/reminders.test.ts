/**
 * Il ricalcolo automatico degli avvisi (src/ui/reminderSync.ts; spec 1.1 §7.4): con l'app montata, ogni cambio delle task
 * o dell'orario, e ogni ritorno in primo piano, riprogramma gli avvisi; toccare un avviso riporta alla Giornata.
 * Il modulo della piattaforma e il ciclo di vita dell'app sono finti; l'orologio è fermo a mercoledì 9 dicembre, 10:00.
 */
import type { PlannedReminder } from '../../src/core/reminders'
import { reminderId } from '../../src/core/reminders'
import { putEntry, putTask } from '../db/helpers'
import { mountApp, openFromMenu, stack } from './helpers'

// Gli avvisi finti: l'ultima lista programmata, quante volte, e i callback di primo piano e del tocco sull'avviso.
const env = vi.hoisted(() => ({
  last: undefined as PlannedReminder[] | undefined,
  keep: [] as number[],
  calls: 0,
  // false: come se le notifiche fossero negate, scheduleReminders non programma niente
  scheduled: true,
  visible: [] as Array<() => void>,
  tapped: [] as Array<() => void>,
}))
vi.mock('../../src/platform/reminders', () => ({
  IMPORTANT_CHANNEL: 'important',
  scheduleReminders: vi.fn(async (list: PlannedReminder[], keep: number[] = []) => {
    env.last = list
    env.keep = keep
    env.calls++
    return env.scheduled
  }),
  onReminderTapped: (cb: () => void) => {
    env.tapped.push(cb)
    return () => {}
  },
  ensureChannel: vi.fn(async () => {}),
  notificationsAllowed: vi.fn(async () => true),
  requestNotifications: vi.fn(async () => true),
  dndAllowed: vi.fn(async () => false),
  openDndSettings: vi.fn(async () => {}),
  openNotificationSettings: vi.fn(async () => {}),
}))
vi.mock('../../src/platform/appLifecycle', () => ({
  onAppHidden: () => () => {},
  onAppVisible: (cb: () => void) => {
    env.visible.push(cb)
    return () => {}
  },
}))

beforeEach(() => {
  env.last = undefined
  env.keep = []
  env.calls = 0
  env.scheduled = true
  env.visible.length = 0
  env.tapped.length = 0
})
afterEach(() => {
  document.body.innerHTML = ''
})

// giovedì 10 dicembre alle ore indicate: il giorno prima di una scadenza di venerdì 11
const thursdayAt = (h: number) => new Date(2026, 11, 10, h)
// aspetta che l'ultima lista programmata soddisfi `check`
const lastList = (check: (list: PlannedReminder[]) => void) => vi.waitFor(() => check(env.last ?? []), { timeout: 2000 })

test('una task importante con scadenza venerdì: un avviso giovedì alle 9:00', async () => {
  const { repo } = await mountApp(async db => {
    await putTask(db, 'Tesina', { location: 'later', due: '2026-12-11' })
  })
  await vi.waitFor(() => expect(env.last).toEqual([]))
  const [task] = await repo.laterTasks()
  await repo.updateTask(task.id, { important: true })
  await lastList(list => expect(list).toEqual([{ id: reminderId(task.id), taskId: task.id, at: thursdayAt(9), title: 'Scade domani', body: 'Tesina' }]))
  // la scadenza è segnata come avvisata, e il ciclo si ferma: al giro dopo non c'è niente da segnare
  await vi.waitFor(async () => expect((await repo.getTask(task.id))?.remindedDue).toBe('2026-12-11'))
})

test('Review Focus 2: spuntare toglie l\'avviso, Annulla lo rimette', async () => {
  let entryId = ''
  const { repo } = await mountApp(async db => {
    const t = await putTask(db, 'Tesina', { important: true, due: '2026-12-11' })
    entryId = (await putEntry(db, t, '2026-12-09')).id
  })
  await lastList(list => expect(list).toHaveLength(1))
  const undo = await repo.setDone(entryId, true)
  await lastList(list => expect(list).toEqual([]))
  await undo()
  await lastList(list => expect(list).toMatchObject([{ at: thursdayAt(9), title: 'Scade domani' }]))
})

test('Review Focus 2: Annulla dopo un avviso già partito non lo ripete', async () => {
  let entryId = ''
  let taskId = ''
  // un orologio che si può far avanzare: parte mercoledì 9 alle 10:00
  let now = new Date(2026, 11, 9, 10)
  // la scadenza è domani e le 9:00 di oggi sono passate: l'avviso parte subito, una volta sola
  const { repo } = await mountApp(async db => {
    const t = await putTask(db, 'Tesina', { important: true, due: '2026-12-10' })
    taskId = t.id
    entryId = (await putEntry(db, t, '2026-12-09')).id
  }, () => now)
  await vi.waitFor(async () => expect((await repo.getTask(taskId))?.remindedDue).toBe('2026-12-10'))
  // cinque secondi dopo l'avviso è partito: il ricalcolo non lo ripete, ma non lo cancella
  now = new Date(now.getTime() + 5000)
  env.visible.forEach(cb => cb())
  await vi.waitFor(() => expect(env.keep).toEqual([reminderId(taskId)]))
  expect(env.last).toEqual([])
  const undo = await repo.setDone(entryId, true)
  await vi.waitFor(() => expect(env.keep).toEqual([]))
  await undo()
  await vi.waitFor(() => expect(env.keep).toEqual([reminderId(taskId)]))
  expect(env.last).toEqual([])
})

test('Revisione I2: spunta e Annulla prima che l\'avviso «subito» parta: torna, allo stesso momento', async () => {
  let entryId = ''
  let taskId = ''
  // l'orologio resta fermo alle 10:00: l'avviso «subito» (tra un secondo) non è ancora partito
  const { repo } = await mountApp(async db => {
    const t = await putTask(db, 'Tesina', { important: true, due: '2026-12-10' })
    taskId = t.id
    entryId = (await putEntry(db, t, '2026-12-09')).id
  })
  await vi.waitFor(async () => expect((await repo.getTask(taskId))?.remindedAt).not.toBeNull())
  const at = (await repo.getTask(taskId))!.remindedAt as number
  const undo = await repo.setDone(entryId, true)
  await lastList(list => expect(list).toEqual([]))
  await undo()
  await lastList(list => expect(list).toEqual([{ id: reminderId(taskId), taskId, at: new Date(at), title: 'Scade domani', body: 'Tesina' }]))
})

test('cambio dell\'orario: l\'avviso si sposta', async () => {
  const { repo } = await mountApp(async db => {
    await putTask(db, 'Tesina', { important: true, location: 'later', due: '2026-12-11' })
  })
  await lastList(list => expect(list[0]?.at).toEqual(thursdayAt(9)))
  await repo.setSetting('reminderTime', '08:00')
  await lastList(list => expect(list[0]?.at).toEqual(thursdayAt(8)))
})

test('al ritorno in primo piano si ricalcola', async () => {
  await mountApp(async db => {
    await putTask(db, 'Tesina', { important: true, location: 'later', due: '2026-12-11' })
  })
  await lastList(list => expect(list).toHaveLength(1))
  await new Promise(resolve => setTimeout(resolve, 100))
  const before = env.calls
  expect(env.visible.length).toBeGreaterThan(0)
  env.visible.forEach(cb => cb())
  await vi.waitFor(() => expect(env.calls).toBeGreaterThan(before))
})

test('toccare un avviso chiude le schermate e torna alla Giornata', async () => {
  const { wrapper } = await mountApp()
  await openFromMenu(wrapper, 'Impostazioni')
  expect(stack()).toEqual(['settings'])
  env.tapped.forEach(cb => cb())
  expect(stack()).toEqual([])
})

test('Revisione I1: con le notifiche negate la scadenza non si segna, e l\'avviso «subito» arriva quando si concedono', async () => {
  env.scheduled = false
  let taskId = ''
  // scadenza domani, le 9:00 di oggi sono passate: sarebbe un avviso «subito»
  const { repo } = await mountApp(async db => {
    taskId = (await putTask(db, 'Tesina', { important: true, location: 'later', due: '2026-12-10' })).id
  })
  await lastList(list => expect(list).toHaveLength(1))
  await new Promise(resolve => setTimeout(resolve, 100))
  expect((await repo.getTask(taskId))?.remindedDue).toBeNull()
  // l'utente attiva le notifiche e torna nell'app
  env.scheduled = true
  env.visible.forEach(cb => cb())
  await lastList(list => expect(list).toMatchObject([{ taskId, at: null, title: 'Scade domani' }]))
  await vi.waitFor(async () => expect((await repo.getTask(taskId))?.remindedDue).toBe('2026-12-10'))
})
