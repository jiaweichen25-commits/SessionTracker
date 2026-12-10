import type { DateKey } from '../dates'
import type { BackupData } from './backup'
import { dayRows, laterRows } from './rows'

const HEADER = ['Giorno', 'Task', 'Categoria', 'Scadenza', 'Stato']

/** Quotes a field holding the separator, a quote or a line break, doubling inner quotes. */
const cell = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** Semicolon-separated, UTF-8 with BOM and CRLF rows, so Excel in Italian opens it as a table. */
export function toCsv(data: BackupData, _today: DateKey): string {
  const rows = [HEADER, ...dayRows(data), ...laterRows(data).map(([task, category, due]) => ['Più avanti', task, category, due, 'da fare'])]
  return '﻿' + rows.map(r => r.map(cell).join(';') + '\r\n').join('')
}
