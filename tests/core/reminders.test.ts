/**
 * Controlla il calcolo degli avvisi delle task importanti (planReminders in src/core/reminders.ts, spec 1.1 §7.4):
 * un avviso il giorno prima della scadenza all'orario scelto, «subito» se quel momento è già passato, mai ripetuto
 * per la stessa scadenza; niente per le task fatte, non importanti, senza scadenza o già scadute. `remindedAt` (il momento
 * dell'avviso programmato) distingue un avviso già partito da uno ancora in attesa (revisione finale, I2).
 */
import type { ReminderTask } from '../../src/core/reminders'
import { planReminders, REMINDER_SOON_MS, reminderId } from '../../src/core/reminders'

// mercoledì 9 dicembre 2026, ore 10:00 (mese 11 = dicembre)
const now = new Date(2026, 11, 9, 10)
// una task importante, da fare, con la scadenza `due` e nessun avviso già gestito
const T = (due: string): ReminderTask => ({ id: 't', title: 'Tesina', due, important: true, done: false, remindedDue: null, remindedAt: null })
// un momento in millisecondi: giorno di dicembre 2026, ora e minuti
const ms = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime()

test('scadenza tra due giorni: avviso domani alle 9:00, da segnare', () => {
  const p = planReminders([T('2026-12-11')], '09:00', now)
  expect(p.reminders).toEqual([{ id: reminderId('t'), taskId: 't', at: new Date(2026, 11, 10, 9), title: 'Scade domani', body: 'Tesina' }])
  expect(p.mark).toEqual([{ taskId: 't', due: '2026-12-11', at: ms(10, 9) }])
})

test('Review Focus 1: scadenza domani, le 9:00 di oggi sono passate: subito, una volta sola', () => {
  const first = planReminders([T('2026-12-10')], '09:00', now)
  expect(first.reminders[0]).toMatchObject({ at: null, title: 'Scade domani' })
  // segnato con il momento in cui parte: tra un secondo
  expect(first.mark).toEqual([{ taskId: 't', due: '2026-12-10', at: now.getTime() + REMINDER_SOON_MS }])
  const again = planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10', remindedAt: now.getTime() - 1 }], '09:00', now)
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
  const future = { ...T('2026-12-11'), remindedDue: '2026-12-11', remindedAt: ms(10, 9) }
  expect(planReminders([future], '08:00', now).reminders[0].at).toEqual(new Date(2026, 11, 10, 8))
  // il momento nuovo si segna
  expect(planReminders([future], '08:00', now).mark).toEqual([{ taskId: 't', due: '2026-12-11', at: ms(10, 8) }])
  // con l'orario di prima non c'è niente da segnare
  expect(planReminders([future], '09:00', now).mark).toEqual([])
  expect(planReminders([{ ...T('2026-12-10'), remindedDue: '2026-12-10', remindedAt: ms(9, 9) }], '08:00', now).reminders).toEqual([])
})

test('Revisione I2: orario spostato più tardi dopo che l\'avviso è partito: non si ripete', () => {
  // partito giovedì 10 alle 9:00; alle 10:00 l'utente porta l'orario alle 20:00
  const thursday = new Date(2026, 11, 10, 10)
  const fired = { ...T('2026-12-11'), remindedDue: '2026-12-11', remindedAt: ms(10, 9) }
  expect(planReminders([fired], '20:00', thursday)).toEqual({ reminders: [], mark: [], keep: [reminderId('t')] })
})

test('Revisione I2: un avviso ancora in attesa si riprogramma allo stesso momento (spunta e Annulla prima dell\'invio)', () => {
  // programmato «subito» mezzo secondo fa: non è ancora partito
  const pending = { ...T('2026-12-10'), remindedDue: '2026-12-10', remindedAt: now.getTime() + 500 }
  const p = planReminders([pending], '09:00', now)
  expect(p.reminders).toEqual([{ id: reminderId('t'), taskId: 't', at: new Date(now.getTime() + 500), title: 'Scade domani', body: 'Tesina' }])
  // niente da segnare: il ricalcolo che segue non cambia niente, e il ciclo si ferma
  expect(p.mark).toEqual([])
})

test('Revisione I2: orario spostato prima di adesso mentre l\'avviso aspetta: parte subito, una volta', () => {
  // scadenza domani, avviso in attesa alle 20:00 di oggi; l'utente porta l'orario alle 8:00, già passate
  const waiting = { ...T('2026-12-10'), remindedDue: '2026-12-10', remindedAt: ms(9, 20) }
  const p = planReminders([waiting], '08:00', now)
  expect(p.reminders[0]).toMatchObject({ at: new Date(now.getTime() + REMINDER_SOON_MS), title: 'Scade domani' })
  expect(p.mark).toEqual([{ taskId: 't', due: '2026-12-10', at: now.getTime() + REMINDER_SOON_MS }])
  // il giro dopo, un attimo più tardi, non cambia niente
  const later = new Date(now.getTime() + 50)
  const again = planReminders([{ ...waiting, remindedAt: now.getTime() + REMINDER_SOON_MS }], '08:00', later)
  expect(again.mark).toEqual([])
  expect(again.reminders[0].at).toEqual(new Date(now.getTime() + REMINDER_SOON_MS))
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
  const reminded = { ...T('2026-12-10'), remindedDue: '2026-12-10', remindedAt: ms(9, 9) }
  expect(planReminders([reminded], '09:00', now).keep).toEqual([reminderId('t')])
  // fatta o non più importante: si cancella
  expect(planReminders([{ ...reminded, done: true }], '09:00', now).keep).toEqual([])
  expect(planReminders([{ ...reminded, important: false }], '09:00', now).keep).toEqual([])
  // un avviso futuro si riprogramma, non si tiene
  expect(planReminders([{ ...T('2026-12-11'), remindedDue: '2026-12-11', remindedAt: ms(10, 9) }], '09:00', now).keep).toEqual([])
})
