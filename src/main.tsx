import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { UIProvider } from './components/ui'
import { requestPersistence } from './db/db'
import './styles/index.css'

registerSW({ immediate: true })
void requestPersistence()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <UIProvider>
        <App />
      </UIProvider>
    </HashRouter>
  </StrictMode>,
)
