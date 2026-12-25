/**
 * La riproduzione di un video (spec Video §7.4 e §7.6): comanda il <video> della schermata, ne ricorda punto e velocità nella scheda, e tiene
 * le regole su chi si ferma: uscendo dall'app, staccando le cuffie o facendo ripartire un audio il video va in pausa, e non riparte mai da sé.
 * Non disegna niente: lo usa VideoPlayerScreen.vue, sia come lettore sia a schermo intero, perché il <video> è lo stesso.
 */
import { computed, onMounted, onScopeDispose, readonly, type Ref, ref, watch } from 'vue'
import { SLOW, startReplay } from '../core/audio'
import type { VideoDocument } from '../core/model'
import { serialQueue } from '../core/serial'
import { HOLD_SPEED, isWide, startAt } from '../core/video'
import { onAppHidden, onAppVisible } from '../platform/appLifecycle'
import { onHeadphoneButton, onHeadphonesOut, videoSource } from '../platform/videos'
import { usePlayer } from './player'
import { useRepo } from './repo'

/** Ogni quanto si guarda a che punto è, mentre va. */
const TICK_MS = 100
/** Ogni quanto si salva il punto, mentre va. */
const SAVE_MS = 10_000
/** La vibrazione quando parte il 2×, come nel riordino delle task. */
const BUZZ_MS = 12
/** Chiuso il lettore, il file si lascia dopo l'animazione d'uscita: prima, il video diventerebbe nero mentre scivola via. */
const LET_GO_MS = 1000

/** Le scritture nelle schede, una alla volta e per tutti i video: riaprendone uno subito si legge il punto appena salvato. */
const saving = serialQueue()

/** Fa andare `doc` nel <video> della schermata, dal punto e alla velocità della sua scheda, finché la schermata è montata. */
export function useVideoPlayback(video: Readonly<Ref<HTMLVideoElement | null>>, doc: VideoDocument) {
  const repo = useRepo()
  const audio = usePlayer()

  /** Vero quando il file è aperto: prima, i comandi non fanno niente e il punto non si scrive. Lo stesso dopo un errore. */
  const ready = ref(false)
  const broken = ref(false)
  /** Vero se il <video> sta andando davvero. */
  const running = ref(false)
  const ended = ref(false)
  const wide = ref(false)
  const position = ref(doc.lastPositionMs)
  const duration = ref(doc.durationMs)
  const speed = ref(doc.speed)
  const held = ref(false)
  /** Fin dove si va piano con «Riascolta piano»; null se si va normali. */
  const slowUntil = ref<number | null>(null)
  /** Mentre il dito trascina la barra il video sta fermo: qui c'è se dopo deve ripartire. Null se non si trascina. */
  const resumeAfter = ref<boolean | null>(null)
  /** Trascinando non cambia niente: il pulsante dice com'era prima. */
  const playing = computed(() => resumeAfter.value ?? running.value)

  let el: HTMLVideoElement | null = null
  let release = () => {}
  let closed = false
  /** Falso se durante l'apertura è successo qualcosa che ferma il video: si apre, ma non parte. */
  let autoplay = true
  /** Il punto da cui partire, quello della scheda all'apertura. */
  let startMs = doc.lastPositionMs
  /** L'ultimo punto scritto nella scheda. */
  let savedMs = doc.lastPositionMs
  /** L'ultimo punto chiesto trascinando mentre il video si stava ancora spostando. */
  let wanted: number | null = null
  /** Vero mentre si è fuori dall'app: il tasto delle cuffie non deve farlo ripartire di nascosto. */
  let away = false
  let ticking: ReturnType<typeof setInterval> | undefined
  let savingTimer: ReturnType<typeof setInterval> | undefined

  /** Il <video>, se risponde ai comandi. */
  const live = (): HTMLVideoElement | null => (ready.value && !broken.value && !closed ? el : null)
  const clamp = (ms: number): number => Math.max(0, Math.min(ms, duration.value ?? Infinity))
  const write = (patch: { lastPositionMs: number } | { speed: number }): void =>
    void saving(() => repo.updateDocument(doc.id, patch)).catch(err => console.error(err))

  function save(ms: number): void {
    const at = Math.round(ms)
    if (!ready.value || broken.value || at === savedMs) return
    savedMs = at
    write({ lastPositionMs: at })
  }

  function applySpeed(): void {
    if (el) el.playbackRate = held.value ? HOLD_SPEED : slowUntil.value !== null ? SLOW : speed.value
  }

  /** Torna alla velocità del video, da «Riascolta piano» e dal 2×. */
  function normalSpeed(): void {
    slowUntil.value = null
    held.value = false
    applySpeed()
  }

  /** Legge a che punto è il video. */
  function update(): void {
    const v = live()
    if (!v || resumeAfter.value !== null) return
    position.value = Math.round(clamp(v.currentTime * 1000))
    if (slowUntil.value !== null && position.value >= slowUntil.value) {
      slowUntil.value = null
      applySpeed()
    }
  }

  function stopTimers(): void {
    clearInterval(ticking)
    clearInterval(savingTimer)
  }

  function play(): void {
    const v = live()
    if (!v) return
    ended.value = false
    v.play().catch((err: unknown) => {
      running.value = !v.paused
      // Fermarlo mentre sta partendo non è un errore.
      if (!(err instanceof DOMException && err.name === 'AbortError')) console.error(err)
    })
    running.value = !v.paused
  }

  /** Ferma il video per una ragione che non è un tocco su Pausa. */
  function stop(): void {
    autoplay = false
    if (resumeAfter.value !== null) resumeAfter.value = false
    el?.pause()
  }

  function seek(ms: number): void {
    const v = live()
    if (!v) return
    normalSpeed()
    ended.value = false
    position.value = Math.round(clamp(ms))
    v.currentTime = position.value / 1000
    save(position.value)
  }

  /** Arrivato in fondo: la prossima volta si riparte dall'inizio. */
  function finish(): void {
    normalSpeed()
    ended.value = true
    if (duration.value !== null) position.value = duration.value
    save(0)
  }

  /** Il punto dove si è, da scrivere nella scheda; 0 se era finito. */
  const here = (v: HTMLVideoElement): number => (v.ended ? 0 : v.currentTime * 1000)

  const events: Record<string, (v: HTMLVideoElement) => void> = {
    durationchange(v) {
      if (Number.isFinite(v.duration)) duration.value = Math.round(v.duration * 1000)
    },
    loadedmetadata(v) {
      wide.value = isWide(v.videoWidth, v.videoHeight)
      position.value = startAt(startMs, duration.value)
      if (position.value > 0) v.currentTime = position.value / 1000
      ready.value = true
      applySpeed()
      if (autoplay) play()
    },
    play(v) {
      running.value = !v.paused
      ended.value = false
      // Mai due suoni insieme, anche quando il video lo fa ripartire la WebView.
      audio.pause()
      stopTimers()
      ticking = setInterval(update, TICK_MS)
      savingTimer = setInterval(() => save(here(v)), SAVE_MS)
    },
    pause(v) {
      running.value = !v.paused
      stopTimers()
      if (resumeAfter.value !== null) return
      held.value = false
      applySpeed()
      update()
      save(here(v))
    },
    timeupdate: update,
    seeked(v) {
      if (resumeAfter.value === null) {
        update()
        // In pausa, arrivare in fondo con un salto non fa sempre partire «ended».
        if (v.ended && v.paused) finish()
      } else if (wanted !== null) {
        v.currentTime = wanted / 1000
        wanted = null
      }
    },
    ended() {
      if (resumeAfter.value === null) finish()
    },
    error(v) {
      console.error('video', v.error?.code, v.error?.message)
      // Il punto è l'ultimo letto: dopo un errore quello del <video> non vale più.
      if (resumeAfter.value === null && !ended.value) save(position.value)
      stop()
      stopTimers()
      resumeAfter.value = null
      running.value = false
      held.value = false
      slowUntil.value = null
      broken.value = true
    },
  }
  const listeners = Object.entries(events).map(([name, run]) => [name, () => el && !closed && run(el)] as const)

  async function open(): Promise<void> {
    el = video.value
    if (!el) return
    for (const [name, listener] of listeners) el.addEventListener(name, listener)
    try {
      await saving(async () => {
        const card = await repo.getDocument(doc.id)
        if (card?.kind !== 'video') return
        startMs = savedMs = card.lastPositionMs
        speed.value = card.speed
      })
      const source = await videoSource(doc.fileName)
      if (closed) return source.release()
      release = source.release
      el.src = source.url
    } catch (err) {
      console.error(err)
      broken.value = true
    }
  }

  const offs = [
    onAppHidden(() => {
      away = true
      const v = live()
      stop()
      if (!v) return
      // Il dito non c'è più: quello che stava trascinando diventa il punto.
      resumeAfter.value = null
      wanted = null
      held.value = false
      applySpeed()
      update()
      save(here(v))
    }),
    onAppVisible(() => (away = false)),
    onHeadphonesOut(stop),
    onHeadphoneButton(() => away || toggle()),
  ]
  // Un audio fatto ripartire dalla notifica o dalle cuffie ferma il video.
  watch(audio.playing, on => on && stop())
  onMounted(() => void open())
  onScopeDispose(() => {
    const v = live()
    if (v) save(here(v))
    closed = true
    stopTimers()
    offs.forEach(off => off())
    if (!el) return
    const old = el
    for (const [name, listener] of listeners) old.removeEventListener(name, listener)
    old.pause()
    setTimeout(() => {
      old.removeAttribute('src')
      old.load()
      release()
    }, LET_GO_MS)
  })

  /** Ferma o fa ripartire; alla fine ricomincia. */
  function toggle(): void {
    const v = live()
    if (!v || resumeAfter.value !== null) return
    if (v.paused) play()
    else v.pause()
  }

  return {
    ready: readonly(ready),
    /** Vero se il file non si apre, o si è rotto a metà. */
    broken: readonly(broken),
    playing,
    /** Vero mentre il dito trascina la barra. */
    dragging: computed(() => resumeAfter.value !== null),
    ended: readonly(ended),
    /** Vero se è più largo che alto: a schermo intero gira. */
    wide: readonly(wide),
    /** Vero mentre «Riascolta piano» va a 0,5×. */
    slow: computed(() => slowUntil.value !== null),
    /** Vero mentre si tiene premuto e va a 2×. */
    held: readonly(held),
    position: readonly(position),
    duration: readonly(duration),
    /** La velocità ricordata, non quella di un momento. */
    speed: readonly(speed),
    toggle,
    /** Salta avanti o indietro, senza uscire dal video. */
    seekBy(ms: number): void {
      if (el && resumeAfter.value === null) seek(el.currentTime * 1000 + ms)
    },
    /** Il dito trascina la barra: si vede quel punto. Se il video si sta ancora spostando, si tiene solo l'ultimo chiesto. */
    scrub(ms: number): void {
      const v = live()
      if (!v) return
      if (resumeAfter.value === null) {
        resumeAfter.value = running.value
        normalSpeed()
        ended.value = false
        v.pause()
      }
      position.value = Math.round(clamp(ms))
      if (v.seeking) wanted = position.value
      else v.currentTime = position.value / 1000
    },
    /** Il dito si alza: si resta lì, e se il video andava riparte. */
    drop(ms: number): void {
      const resume = resumeAfter.value
      resumeAfter.value = null
      wanted = null
      // Prima riparte e poi si sposta: da fermo in fondo, ripartire riporterebbe all'inizio.
      if (resume) play()
      seek(ms)
    },
    /** «Riascolta piano»: indietro di 2 secondi a 0,5×, poi la velocità di prima. Premuto di nuovo va più indietro, piano fin dove si era. */
    replaySlow(): void {
      const v = live()
      if (!v || resumeAfter.value !== null) return
      const replay = startReplay(v.currentTime * 1000, slowUntil.value)
      play()
      seek(replay.positionMs)
      slowUntil.value = replay.slowUntil
      applySpeed()
    },
    /** La velocità mentre si trascina: non si ricorda ancora. */
    setSpeed(v: number): void {
      speed.value = v
      normalSpeed()
    },
    /** La velocità scelta, che resta alla scheda. */
    keepSpeed(v: number): void {
      speed.value = v
      normalSpeed()
      write({ speed: v })
    },
    /** Tenendo premuto mentre va si va a 2×; in pausa non fa niente. */
    hold(on: boolean): void {
      if (on === held.value || (on && (!live() || !running.value))) return
      slowUntil.value = null
      held.value = on
      applySpeed()
      if (on) navigator.vibrate?.(BUZZ_MS)
    },
  }
}
