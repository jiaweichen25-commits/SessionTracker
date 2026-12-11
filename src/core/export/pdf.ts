/**
 * L'export PDF da leggere: giornate, "Più avanti" e note, in tabelle su fogli A4 (jsPDF).
 * Lo usa la schermata Esporta, che carica questo file solo quando serve, perché jsPDF è pesante.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { type DateKey, longDate } from '../dates'
import type { BackupData } from './backup'
import { dayRows, laterRows, noteRows } from './rows'

/** Il margine della pagina, in punti (pt). */
const MARGIN = 40
/** Il colore --primary di tokens.css (#6750A4) in RGB: lo sfondo delle intestazioni delle tabelle. */
const PRIMARY: [number, number, number] = [103, 80, 164]

/** I font standard del PDF hanno il Latin-1 e pochi segni tipografici; tutto il resto (un'emoji) diventa '?'. */
const printable = (s: string) => s.replace(/[^\n\x20-\x7E -ÿ–—‘’“”…€]/gu, '?')

/** Il PDF con tutti i dati non eliminati; `today` è la data scritta sotto il titolo. */
export async function buildPdf(data: BackupData, today: DateKey): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageHeight = doc.internal.pageSize.getHeight()
  doc.setFontSize(18)
  doc.text('SessionTracker', MARGIN, 50)
  doc.setFontSize(10)
  doc.text(printable(`Esportato ${longDate(today)}`), MARGIN, 68)
  // y: dove scrivere sulla pagina, in pt dall'alto.
  let y = 96

  // Una sezione: titolo e tabella. Se in fondo alla pagina resta poco spazio, si comincia una pagina nuova.
  const section = (title: string, head: string[], rows: string[][]) => {
    if (y > pageHeight - 90) {
      doc.addPage()
      y = 50
    }
    doc.setFontSize(13)
    doc.text(title, MARGIN, y)
    autoTable(doc, {
      startY: y + 8,
      margin: { left: MARGIN, right: MARGIN },
      head: [head],
      body: rows.length > 0 ? rows.map(r => r.map(printable)) : [[{ content: 'Nessun elemento', colSpan: head.length }]],
      styles: { fontSize: 9 },
      headStyles: { fillColor: PRIMARY },
    })
    // autoTable segna dove è finita la tabella (anche su un'altra pagina): la sezione dopo parte da lì.
    y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 28
  }

  section('Giornate', ['Giorno', 'Task', 'Categoria', 'Scadenza', 'Stato'], dayRows(data))
  section('Più avanti', ['Task', 'Categoria', 'Scadenza'], laterRows(data))
  section('Note', ['Data', 'Titolo', 'Categoria', 'Nota'], noteRows(data))
  return doc.output('blob')
}
