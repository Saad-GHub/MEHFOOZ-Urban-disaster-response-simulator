import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import App from './App'
import { loadEngine } from './engine/engine'
import './styles/index.css'
import { restoreSession } from './engine/useSimulator'

const root = createRoot(document.getElementById('root')!)

loadEngine()
  .then((engine) => root.render(<App engine={engine} initialState={restoreSession(engine)} />))
  .catch((error) => {
    console.error(error)
    root.render(
      <p className="load-error">
        The simulator could not start. Update your browser, then reload this page.
      </p>,
    )
  })
