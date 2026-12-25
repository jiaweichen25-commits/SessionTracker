/**
 * L'orientamento dello schermo mentre si guarda un video: orizzontale a schermo intero, verticale nel lettore, libero altrove (spec Video §7.5).
 * La WebView non lo sa bloccare da sola (screen.orientation.lock non c'è): lo fa il plugin Java. Nel browser non fa niente.
 * Lo decide un punto solo, VideoPlayerScreen.vue, dalla schermata che c'è.
 */
import { Capacitor } from '@capacitor/core'
import { videoPlugin } from './videoPlugin'

/** 'landscape': orizzontale dal lato in cui si tiene il telefono, anche con la rotazione bloccata; 'free': come vuole il telefono. */
export type Orientation = 'landscape' | 'portrait' | 'free'

let current: Orientation | null = null

/** Chiede un orientamento; due volte lo stesso è un comando solo. Se il plugin non risponde l'app va avanti lo stesso. */
export function setOrientation(to: Orientation): void {
  if (!Capacitor.isNativePlatform() || to === current) return
  current = to
  videoPlugin().orient({ to }).catch(err => console.error(err))
}
