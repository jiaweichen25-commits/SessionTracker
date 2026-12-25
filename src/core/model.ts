/**
 * I tipi dei dati salvati: categorie, task, voci del giorno, note e impostazioni.
 * Li usano il database (db/), l'export e l'interfaccia.
 */
import type { DateKey } from './dates'

/**
 * Un colore delle categorie: --cat-1 … --cat-13 in styles/tokens.css. Il numero è quello salvato, quindi non si riusa per un altro colore.
 * Il 6 (ocra) non si sceglie più, ma le categorie che ce l'hanno lo tengono; l'8 era il marrone e dal 2026-12-25 è il grigio, per scelta dell'utente.
 */
export type ColorIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13

/** Di cosa è una categoria: delle task, delle note, o di un tipo di documento (Leggere, Immagini, Audio, Video). Ogni elenco è separato dagli altri. */
export type CategoryKind = 'task' | 'note' | DocumentKind

/**
 * La forma del segno di una categoria, che prende il posto del pallino (i disegni sono in ui/shapes.ts).
 * Cerchio, quadrato e triangolo non si scelgono più, ma le categorie che li hanno li tengono.
 */
export type Shape = 'star' | 'hexagon' | 'diamond' | 'heart' | 'moon' | 'semicircle' | 'bolt' | 'circle' | 'square' | 'triangle'

/** Ogni record ha un id locale e le date di creazione e modifica, così una futura sincronizzazione potrà unirli; l'eliminazione è morbida: si imposta deletedAt e la riga resta. */
interface Stamped {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

/** Una categoria (Studio, Progetti…): di cosa è, nome, colore, forma e posto nel suo elenco. */
export interface Category extends Stamped {
  kind: CategoryKind
  name: string
  colorIndex: ColorIndex
  shape: Shape
  /** Il posto nell'elenco del suo tipo, 0 in cima. */
  order: number
}

/** Una task. `due` è la scadenza; `location` dice se sta nelle liste dei giorni ('day') o in "Più avanti" ('later'). */
export interface Task extends Stamped {
  title: string
  categoryId: string | null
  due: DateKey | null
  location: 'day' | 'later'
  /** Importante: la categoria speciale delle task; la task ha un avviso il giorno prima della scadenza. */
  important: boolean
  /** La scadenza per cui l'avviso è già stato programmato o mandato, così non si ripete (spec 1.1 §7.4); null se nessuna. */
  remindedDue: DateKey | null
  /** Il momento (ms) in cui parte l'avviso di `remindedDue`: se è passato, l'avviso è partito e non si ripete; null se nessuno. */
  remindedAt: number | null
}

/** La presenza di una task in un giorno ("voce del giorno"): posto nella lista, fatta o da fare. */
export interface Entry extends Stamped {
  taskId: string
  date: DateKey
  /** Il posto nella lista del giorno, 0 in cima; conta solo tra le voci da fare. */
  position: number
  done: boolean
  /** Quando è stata spuntata: "Completate" mostra prima la più recente. */
  doneAt: number | null
  /** Il primo giorno in cui la task è comparsa in una lista; le copie del riporto lo conservano. */
  since: DateKey
  /** Vero quando la pulizia automatica dell'Archivio ha mandato l'intera giornata nel Cestino, così il Cestino può mostrarla e ripristinarla come giornata. */
  trashedAsDay?: boolean
  /** Vero quando l'utente ha ripristinato la giornata dal Cestino: la pulizia automatica non la rimanda più nel Cestino. */
  keptFromAutoClean?: boolean
}

/** Una nota della schermata Note. */
export interface Note extends Stamped {
  /** Il titolo; '' vuol dire senza titolo. Una nota riservata lo vuole. */
  title: string
  text: string
  /** Una categoria delle note, o null. */
  categoryId: string | null
  /** Riservata: il testo si legge solo dopo impronta o PIN del telefono, e non va nel PDF. */
  reserved: boolean
}

/** Quello che ogni file importato ha in comune, che sia un PDF, un'immagine, un audio o un video. */
interface DocumentBase extends Stamped {
  /** Il nome mostrato, di partenza il nome del file senza estensione; si cambia dal suo pannello. */
  name: string
  /** Il nome del file nella cartella privata (ricavato dall'id, mai dal nome scelto dall'utente). */
  fileName: string
  /** Quanto occupa, in byte. */
  size: number
  /** Una categoria del suo stesso tipo (di Leggere per un PDF…), o null. */
  categoryId: string | null
  /** Riservato: si apre solo dopo impronta o PIN del telefono, e l'elenco non ne mostra l'anteprima. */
  reserved: boolean
}

/** La scheda di un PDF, che si legge in «Leggere». */
export interface PdfDocument extends DocumentBase {
  kind: 'pdf'
  /** Quante pagine ha, lette all'import. */
  pageCount: number
  /** La pagina in cui si era, così il lettore riapre il PDF lì; parte da 1. */
  lastPage: number
}

/** La scheda di un'immagine, che si guarda in «Immagini». */
export interface ImageDocument extends DocumentBase {
  kind: 'image'
  /** L'anteprima quadrata dell'elenco, piccola (4-8 KB, misurati sul telefono), come `data:` URL; null se non si è riusciti a crearla. */
  thumb: string | null
}

/** La scheda di un audio, che si ascolta in «Audio». */
export interface AudioDocument extends DocumentBase {
  kind: 'audio'
  /** Quanto dura, letto all'import; null se il file non lo dice. */
  durationMs: number | null
  /** Il punto in cui si era rimasti: 0 all'inizio, e di nuovo 0 quando l'audio finisce. */
  lastPositionMs: number
  /** La velocità scelta per questo audio, mai quella di «Riascolta piano»; parte da 1. */
  speed: number
}

/** La scheda di un video, che si guarda in «Video». */
export interface VideoDocument extends DocumentBase {
  kind: 'video'
  /** Un fotogramma quadrato per l'elenco, come `data:` URL; null se non si è riusciti a ricavarlo. */
  thumb: string | null
  /** Quanto dura, letto all'import; null se il file non lo dice. */
  durationMs: number | null
  /** Il punto in cui si era rimasti: 0 all'inizio, e di nuovo 0 quando il video finisce. */
  lastPositionMs: number
  /** La velocità scelta per questo video, mai quella di «Riascolta piano» né il 2× di quando si tiene premuto; parte da 1. */
  speed: number
}

/** Un file importato nella cartella privata dell'app e la sua scheda: `kind` dice che cos'è. */
export type Document = PdfDocument | ImageDocument | AudioDocument | VideoDocument

/** Che tipo di media è un documento: un PDF, un'immagine, un audio o un video. */
export type DocumentKind = Document['kind']

/** La scheda di un certo tipo: `DocumentOf<'pdf'>` è PdfDocument. */
export type DocumentOf<K extends DocumentKind> = Extract<Document, { kind: K }>

/** Una nota pronta per l'elenco: senza il testo intero. `preview` è il testo, oppure '' per una nota riservata. */
export type NoteSummary = Omit<Note, 'text'> & { preview: string }

/**
 * Le impostazioni salvate: giorno dell'ultimo riporto, ora dell'ultimo backup JSON, pulizia automatica dell'Archivio,
 * orario degli avvisi ('HH:MM') e se il dialog di «Non disturbare» è già comparso (questa non va nel backup).
 */
export type SettingKey = 'lastRolloverDate' | 'lastBackupAt' | 'archiveAutoClean' | 'reminderTime' | 'dndPromptShown'

/** Una riga della tabella delle impostazioni. */
export interface Setting {
  key: SettingKey
  value: unknown
}

/** Una voce del giorno pronta da mostrare, con la sua task e la categoria. `carriedForward`: la task ha una voce anche in un giorno successivo. */
export type EntryView = Entry & { task: Task; category: Category | null; carriedForward: boolean }

/** Annulla l'azione appena fatta; la chiama il pulsante "Annulla" della snackbar. */
export type Undo = () => Promise<void>
