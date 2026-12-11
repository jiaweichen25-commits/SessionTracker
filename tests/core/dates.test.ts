/**
 * Controlla le funzioni sulle date di src/core/dates.ts: scadenze, tab dei tre giorni, etichette del riporto,
 * ultimo backup, selettore di data, date di Note e Archivio.
 * Contiene il test sull'ora legale (Review Focus 1): il cambio d'ora non deve sbagliare né il conto dei giorni né la data.
 */
import * as d from '../../src/core/dates'

const T = '2026-12-09' // oggi, per tutti i test del file: mercoledì 9 dicembre 2026

test('scadenze', () => {
  // Tono: già scaduta = late; mancano 2 giorni o meno = warn (avviso); di più = normal.
  // Entro 6 giorni da oggi si scrive il giorno della settimana, più in là giorno e mese.
  expect(d.dueInfo('2026-12-08', T)).toEqual({ text: 'Scaduta ieri', tone: 'late', icon: 'error' })
  expect(d.dueInfo('2026-12-01', T)?.text).toBe('Scaduta 1 dic')
  expect(d.dueInfo(T, T)).toEqual({ text: 'Scade oggi', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-10', T)).toEqual({ text: 'Entro domani', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-11', T)).toEqual({ text: 'Entro ven 11', tone: 'warn', icon: 'schedule' })
  expect(d.dueInfo('2026-12-14', T)).toEqual({ text: 'Entro lun 14', tone: 'normal', icon: 'event' })
  expect(d.dueInfo('2027-03-03', T)?.text).toBe('Entro 3 mar')
  expect(d.dueInfo(null, T)).toBeNull()
})

test('giorni ed etichette', () => {
  // le tre tab: lunedì 7, martedì 8 e oggi, anche lui con la sua data
  expect(d.lastThreeDays(T)).toEqual(['2026-12-07', '2026-12-08', T])
  expect(d.tabLabel('2026-12-07')).toBe('Lun 7')
  expect(d.tabLabel(T)).toBe('Mer 9')
  expect(d.dayTitle('2026-12-08')).toBe('Martedì 8')
  expect(d.dayTitle(T)).toBe('Mercoledì 9')
  // etichetta del riporto: da quanti giorni la task è in lista (since); nessuna se è comparsa oggi
  expect(d.carriedLabel('2026-12-08', T)).toBe('Da ieri')
  expect(d.carriedLabel('2026-12-06', T)).toBe('Da 3 giorni')
  expect(d.carriedLabel(T, T)).toBeNull()
  // il lunedì dopo oggi, una delle scadenze rapide
  expect(d.nextMonday(T)).toBe('2026-12-14')
  // isSoon accende il pallino su menù e Più avanti: scadenza entro 7 giorni (il 16 sì, il 17 no) o già passata
  expect([d.isSoon('2026-12-16', T), d.isSoon('2026-12-17', T), d.isSoon('2026-12-01', T), d.isSoon(null, T)]).toEqual([true, false, true, false])
})

test('backup', () => {
  // new Date(anno, mese, giorno, ora) conta i mesi da 0: 11 è dicembre, 10 è novembre.
  // Il + davanti a new Date dà i millisecondi, come lastBackupAt nel database.
  const now = new Date(2026, 11, 9, 12)
  expect(d.backupLabel(null, now)).toEqual({ text: 'Nessun backup ancora', stale: true })
  expect(d.backupLabel(+new Date(2026, 11, 6, 20), now)).toEqual({ text: 'Ultimo backup: 3 giorni fa', stale: false })
  expect(d.backupLabel(+new Date(2026, 11, 8, 9), now).text).toBe('Ultimo backup: ieri')
  expect(d.backupLabel(+new Date(2026, 11, 9, 8), now).text).toBe('Ultimo backup: oggi')
  // 24 novembre, 15 giorni prima: oltre 14 giorni il backup è vecchio (stale) e la voce Esporta va evidenziata
  expect(d.backupLabel(+new Date(2026, 10, 24), now).stale).toBe(true)
})

test('ora legale (Review Focus 1)', () => {
  // La notte del 29 marzo 2026 l'orologio va avanti di un'ora: dal 28 al 30 passano 47 ore, ma i giorni sono 2.
  expect(d.daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  // Le 00:30 del 29 marzo (mese 2 = marzo) in Italia sono ancora il 28 in UTC: la data deve essere quella locale.
  expect(d.toKey(new Date(2026, 2, 29, 0, 30))).toBe('2026-03-29')
  expect(d.addDays('2026-03-28', 1)).toBe('2026-03-29')
  // all'indietro sul cambio d'ora: "24 ore fa" darebbe il 28, il giorno prima del 30 è il 29
  expect(d.addDays('2026-03-30', -1)).toBe('2026-03-29')
})

test('nomi per il selettore di data', () => {
  // anche qui il mese parte da 0: 11 è dicembre, 0 è gennaio
  expect(d.monthTitle(2026, 11)).toBe('Dicembre 2026')
  expect(d.monthTitle(2027, 0)).toBe('Gennaio 2027')
  expect(d.mediumDate('2026-12-18')).toBe('Ven 18 dic')
})

test('date di note e archivio, con l\'anno solo se non è quello di oggi', () => {
  expect(d.noteDate(+new Date(2026, 11, 9, 10), T)).toBe('mer 9 dic')
  expect(d.noteDate(+new Date(2025, 10, 20, 8), T)).toBe('gio 20 nov 2025')
  expect(d.archiveTitle('2026-12-05', T)).toBe('Sabato 5 dicembre')
  expect(d.archiveTitle('2025-12-05', T)).toBe('Venerdì 5 dicembre 2025')
  // il riepilogo di ogni giornata nell'Archivio
  expect(d.doneCount(3, 1)).toBe('3 fatte, 1 non fatta')
  expect(d.doneCount(1, 0)).toBe('1 fatta')
  expect(d.doneCount(0, 2)).toBe('2 non fatte')
})

test('data di un backup: 9 dicembre 2026', () => {
  // la data che compare nella conferma prima di importare un backup
  expect(d.fullDate(+new Date(2026, 11, 9, 18, 30))).toBe('9 dicembre 2026')
})
