/**
 * Il punto di partenza dell'app, caricato da index.html: font, icone e stili, tema chiaro o scuro, colore dinamico,
 * il repository dei dati, le pulizie di avvio e il montaggio di App.vue.
 */
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import 'material-symbols/rounded.css'
import './styles/tokens.css'
import './styles/base.css'
import { createApp } from 'vue'
import App from './App.vue'
import { createRepo } from './db/repo'
import { SessionDb } from './db/schema'
import { applyDynamicColor } from './platform/dynamicColor'
import { requestPersistence } from './platform/storage'
import { applySystemTextZoom } from './platform/textZoom'
import { bootstrap } from './ui/bootstrap'
import { RepoKey } from './ui/repo'
import { startTheme } from './ui/theme'

// Tema chiaro o scuro: come il telefono, finché l'utente non ne sceglie uno con il pulsante della Giornata (ui/theme.ts).
startTheme()

// Un solo repository per tutta l'app, con l'orologio vero; i componenti lo prendono con useRepo().
const repo = createRepo(new SessionDb(), () => new Date())

/** L'avvio: chiede l'archiviazione persistente, fa le pulizie di avvio, poi monta l'app. */
async function start(): Promise<void> {
  // L'avvio non aspetta la risposta sull'archiviazione persistente.
  void requestPersistence()
  // Su Android il testo segue la dimensione del carattere del telefono (platform/textZoom.ts)
  // e, da Android 12, i colori seguono lo sfondo del telefono (platform/dynamicColor.ts).
  await Promise.all([applySystemTextZoom(), applyDynamicColor()])
  // Prima dell'interfaccia: categorie predefinite, Cestino scaduto, pulizia dell'Archivio e riporto (ui/bootstrap.ts).
  // Se qualcosa va storto l'app si apre lo stesso: meglio vedere i dati che una pagina bianca.
  try {
    await bootstrap(repo)
  } catch (err) {
    console.error(err)
  }
  createApp(App).provide(RepoKey, repo).mount('#app')
}

void start()
