/**
 * Gli avvisi sul telefono (src/platform/reminders.ts; spec 1.1 §7.4–7.5): il plugin ufficiale
 * @capacitor/local-notifications li programma sul canale «Importante», che crea il plugin Java ImportantChannel.
 * Nel browser non succede niente. Gli errori dei plugin si scrivono nella console e non fermano l'app.
 * Capacitor e i due plugin sono finti.
 */
import type { PlannedReminder } from '../../src/core/reminders'

// Il modulo si ricarica a ogni test: il canale si crea una volta per avvio, e ogni test è un avvio nuovo.
type Module = typeof import('../../src/platform/reminders')
let dndAllowed: Module['dndAllowed'], ensureChannel: Module['ensureChannel'], notificationsAllowed: Module['notificationsAllowed']
let openDndSettings: Module['openDndSettings'], openNotificationSettings: Module['openNotificationSettings']
let requestNotifications: Module['requestNotifications'], scheduleReminders: Module['scheduleReminders'], IMPORTANT_CHANNEL: string
let onReminderTapped: Module['onReminderTapped']

// Se fingere di essere su Android, l'ordine delle chiamate e i due plugin finti; vi.hoisted perché i vi.mock salgono in cima al file.
const env = vi.hoisted(() => {
  const calls: string[] = []
  const track = (name: string, value: unknown = undefined) => vi.fn(async () => { calls.push(name); return value })
  return {
    native: false,
    calls,
    track,
    notifications: {
      checkPermissions: vi.fn(), requestPermissions: vi.fn(), getPending: vi.fn(), cancel: vi.fn(), schedule: vi.fn(),
      addListener: vi.fn(), checkExactNotificationSetting: vi.fn(),
    },
    channel: { createChannel: vi.fn(), isDndAllowed: vi.fn(), openDndSettings: vi.fn(), openNotificationSettings: vi.fn() },
  }
})
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => env.native },
  registerPlugin: () => env.channel,
}))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: env.notifications }))

const NOW = new Date(2026, 11, 9, 22).getTime()
const reminder = (over: Partial<PlannedReminder> = {}): PlannedReminder => ({ id: 7, taskId: 't', at: null, title: 'Scade domani', body: 'Tesina', ...over })

beforeEach(async () => {
  vi.resetModules()
  ;({ dndAllowed, ensureChannel, notificationsAllowed, openDndSettings, openNotificationSettings, requestNotifications, scheduleReminders, IMPORTANT_CHANNEL, onReminderTapped } =
    await import('../../src/platform/reminders'))
  env.calls.length = 0
  env.notifications.checkPermissions.mockResolvedValue({ display: 'granted' })
  env.notifications.requestPermissions.mockResolvedValue({ display: 'granted' })
  env.notifications.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' })
  env.notifications.getPending.mockImplementation(env.track('getPending', { notifications: [{ id: 3 }, { id: 4 }] }))
  env.notifications.cancel.mockImplementation(env.track('cancel'))
  env.notifications.schedule.mockImplementation(env.track('schedule'))
  env.channel.createChannel.mockImplementation(env.track('createChannel'))
  env.channel.isDndAllowed.mockResolvedValue({ allowed: true })
  env.channel.openDndSettings.mockResolvedValue(undefined)
  env.channel.openNotificationSettings.mockResolvedValue(undefined)
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
})
afterEach(() => {
  env.native = false
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

test('nel browser non programma niente e dice che le notifiche ci sono', async () => {
  await scheduleReminders([reminder()])
  await expect(notificationsAllowed()).resolves.toBe(true)
  await expect(requestNotifications()).resolves.toBe(true)
  await expect(dndAllowed()).resolves.toBe(false)
  await openDndSettings()
  await openNotificationSettings()
  expect(env.calls).toEqual([])
  expect(env.channel.openDndSettings).not.toHaveBeenCalled()
})

test('su Android: cancella i pendenti e programma sul canale important, con at null → tra un secondo', async () => {
  env.native = true
  const at = new Date(2026, 11, 10, 9)
  await scheduleReminders([reminder(), reminder({ id: 8, at, body: 'Slide' })])
  expect(env.notifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 3 }, { id: 4 }] })
  expect(env.notifications.schedule).toHaveBeenCalledWith({
    notifications: [
      { id: 7, title: 'Scade domani', body: 'Tesina', channelId: IMPORTANT_CHANNEL, schedule: { at: new Date(NOW + 1000), allowWhileIdle: true }, isExactNotification: true },
      { id: 8, title: 'Scade domani', body: 'Slide', channelId: 'important', schedule: { at, allowWhileIdle: true }, isExactNotification: true },
    ],
  })
})

test('il canale si crea prima di programmare, una volta per avvio', async () => {
  env.native = true
  await scheduleReminders([reminder()])
  await scheduleReminders([reminder()])
  expect(env.calls.indexOf('createChannel')).toBeLessThan(env.calls.indexOf('schedule'))
  expect(env.channel.createChannel).toHaveBeenCalledTimes(1)
  await ensureChannel()
  expect(env.channel.createChannel).toHaveBeenCalledTimes(1)
})

test('lista vuota: cancella i pendenti e non programma niente; senza pendenti non cancella', async () => {
  env.native = true
  await scheduleReminders([])
  expect(env.notifications.cancel).toHaveBeenCalledTimes(1)
  expect(env.notifications.schedule).not.toHaveBeenCalled()
  env.notifications.getPending.mockResolvedValue({ notifications: [] })
  await scheduleReminders([])
  expect(env.notifications.cancel).toHaveBeenCalledTimes(1)
})

test('senza il permesso delle notifiche cancella i pendenti ma non programma, e non chiede il permesso', async () => {
  env.native = true
  env.notifications.checkPermissions.mockResolvedValue({ display: 'denied' })
  await scheduleReminders([reminder()])
  expect(env.notifications.cancel).toHaveBeenCalled()
  expect(env.notifications.schedule).not.toHaveBeenCalled()
  expect(env.notifications.requestPermissions).not.toHaveBeenCalled()
})

test('gli avvisi da tenere non si cancellano', async () => {
  env.native = true
  await scheduleReminders([reminder({ id: 9 })], [4])
  expect(env.notifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 3 }] })
  env.notifications.getPending.mockResolvedValue({ notifications: [{ id: 4 }] })
  env.notifications.cancel.mockClear()
  await scheduleReminders([], [4])
  expect(env.notifications.cancel).not.toHaveBeenCalled()
})

test('permessi e «Non disturbare» su Android passano dai plugin', async () => {
  env.native = true
  env.notifications.checkPermissions.mockResolvedValue({ display: 'denied' })
  await expect(notificationsAllowed()).resolves.toBe(false)
  env.notifications.requestPermissions.mockResolvedValue({ display: 'denied' })
  await expect(requestNotifications()).resolves.toBe(false)
  env.channel.isDndAllowed.mockResolvedValue({ allowed: false })
  await expect(dndAllowed()).resolves.toBe(false)
  env.channel.isDndAllowed.mockResolvedValue({ allowed: true })
  await expect(dndAllowed()).resolves.toBe(true)
  await openDndSettings()
  await openNotificationSettings()
  expect(env.channel.openDndSettings).toHaveBeenCalled()
  expect(env.channel.openNotificationSettings).toHaveBeenCalled()
})

test('se il plugin dà errore, nessuna eccezione', async () => {
  env.native = true
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  env.notifications.schedule.mockRejectedValue(new Error('rotto'))
  await expect(scheduleReminders([reminder()])).resolves.toBe(false)
  env.notifications.checkPermissions.mockRejectedValue(new Error('rotto'))
  await expect(notificationsAllowed()).resolves.toBe(false)
  env.notifications.requestPermissions.mockRejectedValue(new Error('rotto'))
  await expect(requestNotifications()).resolves.toBe(false)
  env.channel.isDndAllowed.mockRejectedValue(new Error('rotto'))
  await expect(dndAllowed()).resolves.toBe(false)
  env.channel.openDndSettings.mockRejectedValue(new Error('rotto'))
  await expect(openDndSettings()).resolves.toBeUndefined()
  env.channel.openNotificationSettings.mockRejectedValue(new Error('rotto'))
  await expect(openNotificationSettings()).resolves.toBeUndefined()
  expect(error).toHaveBeenCalled()
})

test('toccare un avviso chiama il callback; nel browser non si ascolta niente', async () => {
  const remove = vi.fn()
  let handler: (() => void) | undefined
  env.notifications.addListener.mockImplementation(async (_event: string, cb: () => void) => {
    handler = cb
    return { remove }
  })
  const cb = vi.fn()
  onReminderTapped(cb)()
  expect(env.notifications.addListener).not.toHaveBeenCalled()
  env.native = true
  const off = onReminderTapped(cb)
  expect(env.notifications.addListener).toHaveBeenCalledWith('localNotificationActionPerformed', expect.any(Function))
  await Promise.resolve()
  handler?.()
  expect(cb).toHaveBeenCalledTimes(1)
  off()
  await Promise.resolve()
  expect(remove).toHaveBeenCalled()
})

test('Revisione I1: dice se gli avvisi sono davvero programmati', async () => {
  env.native = true
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(scheduleReminders([reminder()])).resolves.toBe(true)
  await expect(scheduleReminders([])).resolves.toBe(true)
  env.notifications.checkPermissions.mockResolvedValue({ display: 'denied' })
  await expect(scheduleReminders([reminder()])).resolves.toBe(false)
  env.notifications.checkPermissions.mockResolvedValue({ display: 'granted' })
  env.notifications.schedule.mockRejectedValue(new Error('rotto'))
  await expect(scheduleReminders([reminder()])).resolves.toBe(false)
  error.mockRestore()
})

test('Revisione I3: avvisi esatti solo se Android li concede, così il plugin non apre mai «Sveglie e promemoria»', async () => {
  env.native = true
  const exact = () => env.notifications.schedule.mock.calls.at(-1)![0].notifications[0].isExactNotification
  await scheduleReminders([reminder()])
  expect(exact()).toBe(true)
  env.notifications.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' })
  await scheduleReminders([reminder()])
  expect(exact()).toBe(false)
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  env.notifications.checkExactNotificationSetting.mockRejectedValue(new Error('rotto'))
  await expect(scheduleReminders([reminder()])).resolves.toBe(true)
  expect(exact()).toBe(false)
  error.mockRestore()
})
