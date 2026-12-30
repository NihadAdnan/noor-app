import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts/fonts.css'
import './index.css'
import App from './App.tsx'
import { Guard } from './components/Guard.tsx'
import { LanguageChoice } from './components/LanguageChoice.tsx'
import { useLang } from './lib/i18n.ts'
import { startWebApp } from './lib/webApp.ts'

/** The first time, Noor asks for the language before anything else */
function Root() {
  return useLang() === null ? <LanguageChoice /> : <App />
}

startWebApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <Root />
    </Guard>
  </StrictMode>,
)
