/**
 * Il punto di partenza dell'app, caricato da index.html: font, icone e stili, tema chiaro o scuro,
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
import { requestPersistence } from './platform/storage'
import { bootstrap } from './ui/bootstrap'
import { RepoKey } from './ui/repo'

// Tema chiaro o scuro come il telefono, anche se cambia con l'app aperta: tokens.css legge data-theme.
const darkQuery = matchMedia('(prefers-color-scheme: dark)')
const applyTheme = () => {
  document.documentElement.dataset.theme = darkQuery.matches ? 'dark' : 'light'
}
applyTheme()
darkQuery.addEventListener('change', applyTheme)

// Un solo repository per tutta l'app, con l'orologio vero; i componenti lo prendono con useRepo().
const repo = createRepo(new SessionDb(), () => new Date())

/** L'avvio: chiede l'archiviazione persistente, fa le pulizie di avvio, poi monta l'app. */
async function start(): Promise<void> {
  // L'avvio non aspetta la risposta sull'archiviazione persistente.
  void requestPersistence()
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
