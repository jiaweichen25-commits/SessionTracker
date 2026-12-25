# android — il progetto Android

Il progetto Android Studio che contiene l'app. L'ha generato Capacitor (`npx cap add android`, Task 14) e di solito non si modifica a mano. Dentro c'è una WebView che carica il sito costruito in `dist/`.

| Cosa | A cosa serve |
|---|---|
| `app/src/main/AndroidManifest.xml` | Le regole dell'app per Android. Modifiche a mano: `android:allowBackup="false"` (niente backup automatico su Google Drive, i dati escono dal telefono solo con l'export); i permessi degli avvisi (`POST_NOTIFICATIONS`, `ACCESS_NOTIFICATION_POLICY`, `USE_EXACT_ALARM` da Android 13 e `SCHEDULE_EXACT_ALARM` fino ad Android 12L), per avvisi all'ora giusta. `USE_EXACT_ALARM` va bene perché l'app non è sul Play Store; sei voci del launcher (`activity-alias`), una per colore dell'icona, di cui una sola accesa. |
| `app/src/main/assets/public/` | La copia del sito, scritta da `npx cap sync`; git la ignora. |
| `app/src/main/java/com/sessiontracker/app/` | `MainActivity.java`, la schermata dell'app, `DynamicColorPlugin.java`, il plugin che dà all'app il colore dello sfondo del telefono (Android 12 e successivi), `DeviceLockPlugin.java`, il plugin dei contenuti riservati (impronta o PIN, schermo protetto), `ImportantChannelPlugin.java`, il canale di notifica «Importante» degli avvisi, che può scavalcare «Non disturbare», con le pagine delle Impostazioni di Android, `AudioService.java`, il servizio che suona gli audio anche a schermo spento (con Media3) e tiene playlist e punti raggiunti (di un audio riservato mostra solo il titolo dato dall'app), `AudioPlayerPlugin.java`, il suo ponte con l'app, `VideoPlugin.java`, che sceglie i video, li copia nella cartella privata, gira lo schermo e avvisa delle cuffie, `VideoFiles.java`, che serve i file dei video alla pagina un pezzo alla volta, anche oltre 2 GB, e `AppIconPlugin.java`, che accende l'icona del colore scelto nelle Impostazioni. Sono gli unici file Java scritti a mano. |
| `app/src/main/res/` | Le risorse scritte a mano: l'icona adattiva dell'app (`mipmap-anydpi-v26/`, con sfondo, disegno e versione monocromatica in `drawable/` e `values/ic_launcher_background.xml`; `ic_launcher_lilla`, `_rosa`, `_pesca`, `_giallo`, `_menta` e `_cielo` sono la stessa icona con gli altri sfondi), la schermata di avvio (`drawable/splash.xml`) e l'icona degli avvisi nella barra di stato (`drawable/ic_stat_important.xml`), tutte vettoriali. |
| `variables.gradle` | Versioni di Android: minima 8.0 (`minSdkVersion 26`), compilazione e target 37. |
| `gradlew`, `gradle/` | Gradle, che compila l'APK. |

## Comandi (dalla cartella principale del progetto)

1. `npm run build`: crea il sito in `dist/`.
2. `npx cap sync android`: lo copia qui, con i plugin.
3. `cd android` e poi `./gradlew assembleDebug`: crea `app/build/outputs/apk/debug/app-debug.apk`. Serve il JDK di Android Studio: `JAVA_HOME` deve puntare a `C:\Program Files\Android\Android Studio\jbr`.
4. `adb install -r app/build/outputs/apk/debug/app-debug.apk`: installa l'app sul telefono collegato con il debug USB.

In alternativa `npx cap open android` apre il progetto in Android Studio, dove il tasto ▶ compila e installa.
