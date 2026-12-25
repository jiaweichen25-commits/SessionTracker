/**
 * Il lettore degli audio visto dall'app: i comandi, lo stato e i punti salvati (spec Audio §8 e §9). Su Android suona il servizio Java
 * (android/.../AudioService.java, attraverso il plugin AudioPlayer), che va avanti a schermo spento e con la pagina ferma: per questo
 * la playlist e i punti raggiunti li tiene lui. Nel browser suona un <audio> con le stesse regole (webAudioPlayer.ts).
 * Lo usa solo ui/player.ts; l'import chiede qui la durata di un file.
 */
import { Capacitor, type PluginListenerHandle, registerPlugin } from '@capacitor/core'
import { AudioRefusedError } from '../core/audio'
import { pickFiles } from './documentFiles'
import { WebAudioPlayer } from './webAudioPlayer'

export { AudioRefusedError }

/** Un audio della playlist, come lo riceve il lettore. */
export interface Track {
  id: string
  /** Il nome del file nella cartella privata. */
  fileName: string
  /** Quello che si legge nella notifica; per uno riservato non è il suo nome. */
  title: string
  /** Riservato: fuori dall'app si vede solo `title`, senza l'autore e la copertina scritti nel file. */
  reserved: boolean
  speed: number
  /** Il punto della scheda: vale solo se il lettore non ne ha salvato uno suo. */
  positionMs: number
  durationMs: number | null
}

/** Com'è il lettore in un certo momento. */
export interface PlayerState {
  /** Cresce a ogni stato: uno più vecchio dell'ultimo ricevuto si butta. */
  seq: number
  /** L'audio caricato; null se non ce n'è. */
  id: string | null
  playing: boolean
  /** Vero se un'altra app l'ha zittito per un momento (un avviso, il navigatore) e ripartirà da solo. Una telefonata non conta: dura. */
  interrupted: boolean
  positionMs: number
  /** Quando si è letto positionMs, con l'orologio del telefono: da lì il punto si calcola (core/audio.ts, positionAt). */
  at: number
  durationMs: number | null
  /** La velocità scelta, mai lo 0,5 di «Riascolta piano». */
  speed: number
  /** Vero mentre va piano per «Riascolta piano». */
  slow: boolean
  /** Vero quando l'ultimo audio è arrivato in fondo. */
  ended: boolean
  /** Con `id` null: si è chiuso perché il file non si legge. */
  failed: boolean
}

/**
 * Il lettore. Un audio parte dal punto che il lettore ha salvato, se ce n'è uno, altrimenti da quello della scheda: si ascolta solo da qui,
 * quindi quello del lettore non è mai più vecchio.
 */
export interface AudioPlayer {
  /** Carica la playlist e fa partire l'audio `id`. */
  play(queue: Track[], id: string): Promise<void>
  /** Aggiorna titoli, ordine e velocità della playlist senza disturbare l'audio che suona, che tiene il suo punto e la sua velocità. Senza di lui dentro, non fa niente. */
  setQueue(queue: Track[]): Promise<void>
  pause(): Promise<void>
  resume(): Promise<void>
  seek(positionMs: number): Promise<void>
  /** Passa al prossimo (1) o al precedente (-1); se non c'è, non fa niente. */
  skip(step: 1 | -1): Promise<void>
  replaySlow(): Promise<void>
  setSpeed(speed: number): Promise<void>
  /** Ferma e toglie l'audio. Quando risponde, il suo ultimo punto è già salvato. */
  close(): Promise<void>
  state(): Promise<PlayerState>
  /** I punti salvati e non ancora riportati nelle schede, per id, compreso quello dell'audio che suona. */
  savedPositions(): Promise<Record<string, number>>
  /** Dimentica i punti riportati nelle schede, ma solo se nel frattempo non sono cambiati. */
  forget(positions: Record<string, number>): Promise<void>
  /** Quanto dura un file della cartella privata, null se non lo dice. Lancia AudioRefusedError se non si può suonare. */
  duration(fileName: string): Promise<number | null>
  /** `cb` riceve ogni nuovo stato; la funzione restituita smette di ascoltare. */
  onState(cb: (s: PlayerState) => void): () => void
}

/** Il plugin Java: gli stessi comandi, con i dati dentro un oggetto come vuole Capacitor. */
interface AudioPlayerPlugin {
  play(o: { queue: Track[]; id: string }): Promise<void>
  setQueue(o: { queue: Track[] }): Promise<void>
  pause(): Promise<void>
  resume(): Promise<void>
  seek(o: { positionMs: number }): Promise<void>
  skip(o: { step: 1 | -1 }): Promise<void>
  replaySlow(): Promise<void>
  setSpeed(o: { speed: number }): Promise<void>
  close(): Promise<void>
  state(): Promise<PlayerState>
  savedPositions(): Promise<{ positions: Record<string, number> }>
  forget(o: { positions: Record<string, number> }): Promise<void>
  duration(o: { fileName: string }): Promise<{ durationMs?: number | null }>
  addListener(event: 'state', cb: (s: PlayerState) => void): Promise<PluginListenerHandle>
}

/** Un campo nullo può arrivare da Java come campo che manca. */
const complete = (s: PlayerState): PlayerState => ({ ...s, id: s.id ?? null, durationMs: s.durationMs ?? null })

/** Il lettore di Android. */
function androidPlayer(): AudioPlayer {
  const plugin = registerPlugin<AudioPlayerPlugin>('AudioPlayer')
  return {
    play: (queue, id) => plugin.play({ queue, id }),
    setQueue: queue => plugin.setQueue({ queue }),
    pause: () => plugin.pause(),
    resume: () => plugin.resume(),
    seek: positionMs => plugin.seek({ positionMs }),
    skip: step => plugin.skip({ step }),
    replaySlow: () => plugin.replaySlow(),
    setSpeed: speed => plugin.setSpeed({ speed }),
    close: () => plugin.close(),
    state: async () => complete(await plugin.state()),
    savedPositions: async () => (await plugin.savedPositions()).positions,
    forget: positions => plugin.forget({ positions }),
    async duration(fileName) {
      try {
        return (await plugin.duration({ fileName })).durationMs ?? null
      } catch (err) {
        throw (err as { code?: string }).code === 'REFUSED' ? new AudioRefusedError() : err
      }
    },
    onState(cb) {
      const handle = plugin.addListener('state', s => cb(complete(s)))
      handle.catch(err => console.error(err))
      return () => void handle.then(h => h.remove(), () => {})
    },
  }
}

/** Si crea al primo uso, come gli altri plugin: i test che fingono @capacitor/core senza registerPlugin importano l'app. */
let created: AudioPlayer | undefined
const player = (): AudioPlayer => (created ??= Capacitor.isNativePlatform() ? androidPlayer() : new WebAudioPlayer())

/** Il lettore, quello di Android o quello del browser. */
export const audioPlayer: AudioPlayer = {
  play: (queue, id) => player().play(queue, id),
  setQueue: queue => player().setQueue(queue),
  pause: () => player().pause(),
  resume: () => player().resume(),
  seek: positionMs => player().seek(positionMs),
  skip: step => player().skip(step),
  replaySlow: () => player().replaySlow(),
  setSpeed: speed => player().setSpeed(speed),
  close: () => player().close(),
  state: () => player().state(),
  savedPositions: () => player().savedPositions(),
  forget: positions => player().forget(positions),
  duration: fileName => player().duration(fileName),
  onState: cb => player().onState(cb),
}

/** Fa scegliere uno o più audio dal telefono; elenco vuoto se l'utente annulla. Gli OGG per Android sono a volte `application/ogg`. */
export const pickAudio = (): Promise<File[]> => pickFiles('audio/*,application/ogg', true)
