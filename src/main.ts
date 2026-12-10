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

const darkQuery = matchMedia('(prefers-color-scheme: dark)')
const applyTheme = () => {
  document.documentElement.dataset.theme = darkQuery.matches ? 'dark' : 'light'
}
applyTheme()
darkQuery.addEventListener('change', applyTheme)

const repo = createRepo(new SessionDb(), () => new Date())

async function start(): Promise<void> {
  void requestPersistence()
  try {
    await bootstrap(repo)
  } catch (err) {
    console.error(err)
  }
  createApp(App).provide(RepoKey, repo).mount('#app')
}

void start()
