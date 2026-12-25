/**
 * L'audio caricato, condiviso da tutta l'app: quale è, com'è il lettore, la sua playlist, e i comandi (spec Audio §7 e §8).
 * È l'unico che parla con platform/audioPlayer.ts, e l'unico che riporta nelle schede i punti raggiunti: il lettore li salva da sé,
 * anche con l'app ferma, e qui si raccolgono a ogni pausa, chiusura o cambio di audio, uscendo dall'app, rientrando e all'avvio.
 * Un audio riservato fuori dall'app non dice il suo nome, e se non suona si chiude dopo più di un minuto fuori dall'app.
 * Lo usano l'elenco, il lettore e la barretta; App.vue chiama una volta usePlayerSync().
 */
import { liveQuery } from 'dexie'
import { computed, onScopeDispose, readonly, type Ref, shallowRef, watch } from 'vue'
import { AudioRefusedError, playlistOf } from '../core/audio'
import type { AudioDocument } from '../core/model'
import { serialQueue } from '../core/serial'
import type { Repo } from '../db/repo'
import { onAppHidden, onAppVisible } from '../platform/appLifecycle'
import { audioPlayer, type PlayerState, type Track } from '../platform/audioPlayer'
import { useLayers } from './layers'
import { useMediaImport } from './mediaImport'
import { useRepo } from './repo'
import { RELOCK_MS } from './reserved'
import { useSnackbar } from './snackbar'

/** Gli audio dell'elenco, dal più recente, tenuti aggiornati da usePlayerSync. */
const docs = shallowRef<AudioDocument[]>([])
/** L'audio caricato: cambia già al tocco, prima che il lettore risponda. */
const id = shallowRef<string | null>(null)
/** L'ultimo stato dell'audio caricato; null finché il lettore non risponde. */
const state = shallowRef<PlayerState | null>(null)

/** Il numero dell'ultimo stato ricevuto: quelli più vecchi si ignorano. */
let lastSeq = -1
/** L'audio chiesto e non ancora partito: fino ad allora gli stati parlano di quello di prima. */
let asked: string | null = null
/** Cambia a ogni richiesta: chi stava aspettando per farne partire un'altra si accorge di essere superato. */
let request = 0
/** Vero durante l'import di un backup: niente si scrive e niente parte. */
let suspended = false
/** Vero se un audio riservato era da chiudere mentre un'altra app lo zittiva: si decide appena quel momento finisce. */
let closeLater = false
/** L'ultima playlist mandata al lettore, senza i punti: si rimanda solo se cambia qualcos'altro. */
let sentQueue = ''

const { files } = useMediaImport()
const playlist = computed(() => (id.value === null ? [] : playlistOf(docs.value, id.value, files.value)))
/** Vero se suona, e già da quando lo si è chiesto: il lettore ci mette un attimo a rispondere. */
const playing = computed(() => id.value !== null && (state.value === null || state.value.playing))
/** Il pulsante che ferma e fa ripartire, uguale nel lettore e nella barretta. */
const toggleButton = computed(() =>
  playing.value ? { icon: 'pause', label: 'Pausa' } : state.value?.ended ? { icon: 'replay', label: 'Ricomincia' } : { icon: 'play_arrow', label: 'Riproduci' },
)
const doc = computed(() => docs.value.find(d => d.id === id.value) ?? null)

/** Un comando senza niente da aspettare: se non riesce l'errore va nella console. */
const send = (command: Promise<void>): void => void command.catch(err => console.error(err))

/** Il nome di un audio riservato fuori dall'app: notifica, schermata di blocco, cuffie e auto si leggono anche a telefono bloccato. */
const RESERVED_TITLE = 'Audio riservato'

const toTracks = (list: AudioDocument[]): Track[] =>
  list.map(d => ({ id: d.id, fileName: d.fileName, title: d.reserved ? RESERVED_TITLE : d.name, reserved: d.reserved, speed: d.speed, positionMs: d.lastPositionMs, durationMs: d.durationMs }))

const fingerprint = (tracks: Track[]): string => JSON.stringify(tracks.map(t => [t.id, t.fileName, t.title, t.reserved, t.speed]))

// Una raccolta alla volta: due insieme potrebbero scrivere nella scheda un punto vecchio sopra uno nuovo.
const collecting = serialQueue()

/** Scrive nelle schede i punti salvati dal lettore, anche in quelle nel Cestino, e glieli fa dimenticare. Una scheda che non esiste più si ignora. */
async function collectNow(repo: Repo): Promise<void> {
  const positions = await audioPlayer.savedPositions()
  for (const [docId, ms] of Object.entries(positions)) await repo.updateDocument(docId, { lastPositionMs: ms })
  if (Object.keys(positions).length > 0) await audioPlayer.forget(positions)
}

function collect(repo: Repo): Promise<void> {
  return collecting(async () => {
    if (!suspended) await collectNow(repo)
  })
}

/** Non c'è più un audio caricato: il lettore, se è aperto, si chiude con quello che ha sopra. */
function unload(): void {
  request++
  asked = null
  id.value = null
  state.value = null
  closeLater = false
  sentQueue = ''
  useLayers().closeFrom('player')
}

/** Un nuovo stato dal lettore. */
function receive(repo: Repo, s: PlayerState): void {
  if (s.seq <= lastSeq) return
  lastSeq = s.seq
  // A ogni pausa, fine, chiusura e cambio di audio c'è un punto da riportare.
  if (!s.playing || s.id !== state.value?.id) send(collect(repo))
  if (asked !== null && s.id !== asked) return
  asked = null
  if (s.id === null) {
    if (id.value !== null) unload()
    if (s.failed) useSnackbar().show(new AudioRefusedError().message)
    return
  }
  id.value = s.id
  state.value = s
  if (closeLater && !s.interrupted) {
    closeLater = false
    send(closeIfReserved(repo))
  }
}

/** Manda al lettore la playlist, se è cambiata: un nome, l'ordine, una categoria, un audio in più o in meno. */
function syncQueue(): void {
  if (id.value === null || asked !== null || playlist.value.length === 0) return
  const tracks = toTracks(playlist.value)
  const print = fingerprint(tracks)
  if (print === sentQueue) return
  sentQueue = print
  send(audioPlayer.setQueue(tracks))
}

/** Apre il lettore su un audio e lo fa partire dal suo punto. Se è già lui quello caricato, apre soltanto. */
async function play(repo: Repo, docId: string): Promise<void> {
  if (suspended) return
  useLayers().open('player')
  if (id.value === docId) return
  const mine = ++request
  asked = docId
  id.value = docId
  state.value = null
  try {
    // Prima i punti nelle schede, poi le schede: così si parte da quelli giusti.
    await collect(repo).catch(err => console.error(err))
    const list = playlistOf(await repo.documents('audio'), docId, files.value)
    if (mine !== request) return
    if (list.length === 0) throw new Error(`Document ${docId} not found`)
    const tracks = toTracks(list)
    sentQueue = fingerprint(tracks)
    await audioPlayer.play(tracks, docId)
    // Le schede possono essere cambiate mentre partiva.
    if (mine === request) syncQueue()
  } catch (err) {
    if (mine !== request) return
    console.error(err)
    unload()
    useSnackbar().show(new AudioRefusedError().message)
  }
}

/** Ferma e toglie l'audio; il punto è già salvato, e torna nella scheda. */
async function close(): Promise<void> {
  try {
    await audioPlayer.close()
  } finally {
    unload()
  }
}

/**
 * Chiude l'audio caricato se è riservato e non suona: chi ha in mano il telefono sbloccato non deve poterlo riprendere senza impronta.
 * Se un'altra app l'ha solo zittito un momento si aspetta: stava suonando, e di solito riparte da sé.
 * Si chiama dopo aver ricevuto lo stato vero del lettore: quello ricordato può essere vecchio, se intanto lo si è ripreso o fermato dalla schermata di blocco.
 */
async function closeIfReserved(repo: Repo): Promise<void> {
  const docId = id.value
  if (docId === null || playing.value) return
  if (state.value?.interrupted) {
    closeLater = true
    return
  }
  const card = await repo.getDocument(docId)
  // Mentre il database rispondeva può essere ripartito, o cambiato.
  if (card?.reserved && id.value === docId && !playing.value) await close()
}

/** Un passo che non deve fermare quello che viene dopo: se il lettore non risponde, l'errore va nella console. */
const attempt = (step: Promise<void>): Promise<void> => step.catch(err => console.error(err))

/** Prima di eliminare un audio: se è quello caricato lo chiude, e ne riporta il punto nella scheda, così «Annulla» la rimette giusta. Si elimina anche se il lettore non risponde. */
async function letGo(repo: Repo, docId: string): Promise<void> {
  if (id.value === docId) await attempt(close())
  await attempt(collect(repo))
}

/** Prima di importare un backup: chiude l'audio, riporta tutti i punti, e poi non scrive e non fa partire più niente finché non si chiama il risultato. Se il lettore non risponde si importa lo stesso. */
async function suspend(repo: Repo): Promise<() => void> {
  await attempt(close())
  await collecting(async () => {
    await attempt(collectNow(repo))
    // Qui dentro, non dopo: una raccolta già in coda non deve scrivere a import cominciato.
    suspended = true
  })
  return () => {
    suspended = false
    send(collect(repo))
  }
}

/** L'audio caricato e i comandi. */
export function usePlayer() {
  return {
    id: readonly(id),
    state: readonly(state) as Readonly<Ref<PlayerState | null>>,
    /** La playlist dell'audio caricato, lui compreso. */
    playlist: playlist as Readonly<Ref<AudioDocument[]>>,
    /** La scheda dell'audio caricato. */
    doc: doc as Readonly<Ref<AudioDocument | null>>,
    playing: playing as Readonly<Ref<boolean>>,
    toggleButton: toggleButton as Readonly<Ref<{ icon: string; label: string }>>,
    play,
    /** Ferma l'audio perché parte un video. Anche uno zittito per un momento: se no ripartirebbe sopra il video. */
    pause(): void {
      if (playing.value || state.value?.interrupted) send(audioPlayer.pause())
    },
    toggle: () => send(playing.value ? audioPlayer.pause() : audioPlayer.resume()),
    seek: (ms: number) => send(audioPlayer.seek(ms)),
    skip: (step: 1 | -1) => send(audioPlayer.skip(step)),
    replaySlow: () => send(audioPlayer.replaySlow()),
    /** La velocità mentre si trascina: solo nel lettore. */
    setSpeed: (v: number) => send(audioPlayer.setSpeed(v)),
    /** La velocità scelta: nel lettore e nella scheda. */
    async keepSpeed(repo: Repo, v: number): Promise<void> {
      const docId = id.value
      if (docId === null) return
      send(audioPlayer.setSpeed(v))
      await repo.updateDocument(docId, { speed: v })
    },
    close,
    collect,
    letGo,
    suspend,
  }
}

/** Collega il lettore ai dati e al ciclo di vita dell'app. La chiama App.vue, una volta: se l'app si riapre mentre un audio suona, lo ritrova. */
export function usePlayerSync(): void {
  const repo = useRepo()
  // Il lettore conta gli stati da capo quando riparte insieme all'app.
  lastSeq = -1
  suspended = false
  unload()
  /** Richiede lo stato e i punti; `expired`: si è stati fuori più di un minuto, e un audio riservato che non suona si chiude. */
  const refresh = (expired: boolean): void => {
    send(audioPlayer.state().then(s => {
      receive(repo, s)
      return expired ? closeIfReserved(repo) : undefined
    }))
    send(collect(repo))
  }
  const subscription = liveQuery(() => repo.documents('audio')).subscribe({
    next: list => (docs.value = list),
    error: err => console.error(err),
  })
  const stopWatch = watch(playlist, syncQueue)
  const offState = audioPlayer.onState(s => receive(repo, s))
  let hiddenAt: number | null = null
  const offHidden = onAppHidden(() => {
    hiddenAt = Date.now()
    send(collect(repo))
  })
  // Rientrando si richiede lo stato: con la pagina ferma qualche evento può essersi perso.
  const offVisible = onAppVisible(() => {
    const expired = hiddenAt !== null && Date.now() - hiddenAt > RELOCK_MS
    hiddenAt = null
    refresh(expired)
  })
  // L'app è appena nata: da quanto se ne era usciti non si sa, e vale come più di un minuto.
  refresh(true)
  onScopeDispose(() => {
    subscription.unsubscribe()
    stopWatch()
    offState()
    offHidden()
    offVisible()
  })
}
