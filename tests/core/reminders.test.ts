/**
 * Controlla il calcolo degli avvisi delle task importanti (planReminders in src/core/reminders.ts, spec 1.1 §7.4):
 * un avviso il giorno prima della scadenza all'orario scelto, «subito» se quel momento è già passato, mai ripetuto
 * per la stessa scadenza; niente per le task fatte, non importanti, senza scadenza o già scadute.
 */
import type { ReminderTask } from '../../src/core/reminders'
import { planReminders, reminderId } from '../../src/core/reminders'

// mercoledì 9 dicembre 2026, ore 10:00 (mese 11 = dicembre)
const now = new Date(2026, 11, 9, 10)
// una task importante, da fare, con la scadenza `due` e nessun avviso già gestito
const T = (due: string): ReminderTask => ({ id: 't', title: 'Tesina', due, important: true, done: false, remindedDue: null })

test('scadenza tra due giorni: avviso domani alle 9:00, da segnare', () => {
  const p = planReminders([T('2026-12-11')], '09:00', now)
  expect(p.reminders).toEqual([{ id: reminderId('t'), taskId: 't', at: new Date(2026, 11, 10, 9), title: 'Scade domani', body: 'Tesina' }])
  expect(p.mark).toEqual([{ taskId: 't', due: '2026-12-11' }])
})

test('Review Focus 1: scadenza domani, le 9:00 di oggi sono passate: subito, una volta sola', () => {
  const first = planReminders([T('2026-12-10')], '09:00', now)
  expect(first.reminders[0]).toMatchObject({ at: null, title: 'Scade domani' })
  expect(first.mark).toEqual([{ taskId: 't', due: '2026-12-10' }])
  const again = planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10' }], '09:00', now)
  // niente di nuovo, ma l'avviso già partito (o ancora in attesa) non si cancella
  expect(again).toEqual({ reminders: [], mark: [], keep: [reminderId('t')] })
})

test('scadenza oggi e mai avvisata: subito, «Scade oggi»', () => {
  expect(planReminders([T('2026-12-09')], '09:00', now).reminders[0]).toMatchObject({ at: null, title: 'Scade oggi' })
})

test('scadenza passata, task fatta, non importante o senza scadenza: niente', () => {
  const none = [T('2026-12-08'), { ...T('2026-12-11'), done: true }, { ...T('2026-12-11'), important: false }, { ...T('2026-12-11'), due: null }]
  expect(planReminders(none, '09:00', now)).toEqual({ reminders: [], mark: [], keep: [] })
})

test('Review Focus 3: un avviso futuro si sposta con l\'orario; uno passato non si ripete', () => {
  const future = { ...T('2026-12-11'), remindedDue: '2026-12-11' }
  expect(planReminders([future], '08:00', now).reminders[0].at).toEqual(new Date(2026, 11, 10, 8))
  expect(planReminders([future], '08:00', now).mark).toEqual([])
  expect(planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10' }], '08:00', now).reminders).toEqual([])
})

test('una nuova scadenza riarma l\'avviso', () => {
  expect(planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-08' }], '09:00', now).reminders).toHaveLength(1)
})

test('orario con i minuti: avviso il giorno prima alle 21:30', () => {
  expect(planReminders([T('2026-12-11')], '21:30', now).reminders[0].at).toEqual(new Date(2026, 11, 10, 21, 30))
})

test('reminderId è stabile, positivo e diverso tra due id', () => {
  expect(reminderId('a')).toBe(reminderId('a'))
  expect(reminderId('a')).toBeGreaterThan(0)
  expect(reminderId('a')).not.toBe(reminderId('b'))
  const uuid = '3f1c2a9e-8b7d-4c6e-9f10-2a3b4c5d6e7f'
  expect(Number.isInteger(reminderId(uuid))).toBe(true)
  expect(reminderId(uuid)).toBeLessThanOrEqual(0x7fffffff)
})

test('un avviso il cui momento è passato non si cancella finché la task resta da fare', () => {
  // programmato «subito» un attimo fa, o alle 9:00 ma Android lo ha spostato: il ricalcolo non deve toglierlo
  const reminded = { ...T('2026-12-10'), remindedDue: '2026-12-10' }
  expect(planReminders([reminded], '09:00', now).keep).toEqual([reminderId('t')])
  // fatta o non più importante: si cancella
  expect(planReminders([{ ...reminded, done: true }], '09:00', now).keep).toEqual([])
  expect(planReminders([{ ...reminded, important: false }], '09:00', now).keep).toEqual([])
  // un avviso futuro si riprogramma, non si tiene
  expect(planReminders([{ ...T('2026-12-11'), remindedDue: '2026-12-11' }], '09:00', now).keep).toEqual([])
})
