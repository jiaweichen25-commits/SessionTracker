import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { type DateKey, longDate } from '../dates'
import type { BackupData } from './backup'
import { dayRows, laterRows, noteRows } from './rows'

const MARGIN = 40
const PRIMARY: [number, number, number] = [103, 80, 164]

/** The standard PDF fonts carry Latin-1 and a few typographic marks; anything else (an emoji) becomes '?'. */
const printable = (s: string) => s.replace(/[^\n\x20-\x7E -ÿ–—‘’“”…€]/gu, '?')

export async function buildPdf(data: BackupData, today: DateKey): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageHeight = doc.internal.pageSize.getHeight()
  doc.setFontSize(18)
  doc.text('SessionTracker', MARGIN, 50)
  doc.setFontSize(10)
  doc.text(printable(`Esportato ${longDate(today)}`), MARGIN, 68)
  let y = 96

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
    y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 28
  }

  section('Giornate', ['Giorno', 'Task', 'Categoria', 'Scadenza', 'Stato'], dayRows(data))
  section('Più avanti', ['Task', 'Categoria', 'Scadenza'], laterRows(data))
  section('Note', ['Data', 'Nota'], noteRows(data))
  return doc.output('blob')
}
