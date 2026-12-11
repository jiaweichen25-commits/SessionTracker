/**
 * L'export CSV per Excel e Fogli Google: giornate e "Più avanti" in un'unica tabella.
 * Lo usa la schermata Esporta (ui/screens/ExportScreen.vue).
 */
import type { DateKey } from '../dates'
import type { BackupData } from './backup'
import { dayRows, laterRows } from './rows'

const HEADER = ['Giorno', 'Task', 'Categoria', 'Scadenza', 'Stato']

/** Mette tra virgolette un campo che contiene il separatore, una virgoletta o un a capo, raddoppiando le virgolette interne. */
const cell = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** Separato da punto e virgola, UTF-8 con BOM e righe CRLF, così Excel in italiano lo apre come tabella. `_today` per ora non serve. */
export function toCsv(data: BackupData, _today: DateKey): string {
  // Le task di "Più avanti" vanno in fondo, con "Più avanti" al posto del giorno.
  const rows = [HEADER, ...dayRows(data), ...laterRows(data).map(([task, category, due]) => ['Più avanti', task, category, due, 'da fare'])]
  // La stringa tra apici contiene solo il BOM (U+FEFF), un carattere invisibile: dice a Excel che il file è in UTF-8.
  return '﻿' + rows.map(r => r.map(cell).join(';') + '\r\n').join('')
}
