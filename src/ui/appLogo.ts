/**
 * Il disegno dell'icona dell'app, per mostrarla dentro l'app (components/IconColorPicker.vue): gli stessi tracciati e colori di
 * android/app/src/main/res/drawable/ic_launcher_foreground.xml, sulla griglia 108. Un test li confronta (tests/platform/appIcon.test.ts).
 */

/** I tre segni: il tracciato sulla griglia da 24, il colore e la trasformazione che lo porta al suo posto. */
export const APP_LOGO_SIGNS = [
  { path: 'M12,2.8L14.76,9L21.51,9.71L16.47,14.25L17.88,20.89L12,17.5L6.12,20.89L7.53,14.25L2.49,9.71L9.24,9z', color: '#F2B705', transform: 'translate(31.25 31.75) scale(0.60417)' },
  { path: 'M12,2.6L19.6,12L12,21.4L4.4,12z', color: '#E5484D', transform: 'translate(31.5 47) scale(0.58333)' },
  { path: 'M20.4,14.6A9,9 0,1 1,9.4 3.6a7.4,7.4 0,0 0,11 11z', color: '#1971E0', transform: 'translate(31.75 62.25) scale(0.5625)' },
]

/** Le tre righe bianche. */
export const APP_LOGO_LINES = 'M52,39h20M52,54h20M52,69h13'
