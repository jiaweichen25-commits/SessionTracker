/**
 * L'export CSV per Excel e Fogli Google: giornate e "Più avanti" in un'unica tabella.
 * Lo usa la schermata Esporta (ui/screens/ExportScreen.vue).
 */
import type { DateKey } from '../dates'
import type { BackupData } from './backup'
import { dayRows, laterRows } from './rows'

const HEADER = ['Giorno', 'Task', 'Categoria', 'Scadenza', 'Stato']

/**
 * Un campo del CSV. Se inizia con = + - @ (o tab, a capo) Excel e Fogli lo leggerebbero come formula ("- comprare latte"
 * diventa #NOME?): un apostrofo davanti lo tiene come testo. Poi va tra virgolette se contiene il separatore,
 * una virgoletta o un a capo, con le virgolette interne raddoppiate.
 */
const cell = (raw: string) => {
  const v = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** Separato da punto e virgola, UTF-8 con BOM e righe CRLF, così Excel in italiano lo apre come tabella. `_today` per ora non serve. */
export function toCsv(data: BackupData, _today: DateKey): string {
  // Le task di "Più avanti" vanno in fondo, con "Più avanti" al posto del giorno.
  const rows = [HEADER, ...dayRows(data), ...laterRows(data).map(([task, category, due]) => ['Più avanti', task, category, due, 'da fare'])]
  // La stringa tra apici contiene solo il BOM (U+FEFF), un carattere invisibile: dice a Excel che il file è in UTF-8.
  return '﻿' + rows.map(r => r.map(cell).join(';') + '\r\n').join('')
}
