import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { initSync } from '@/lib/sync'

// Удаляем устаревшие локальные копии персональных данных и GitHub-ключ синхронизации.
for (const key of ['cyberx_spins', 'cyberx_db_token', 'cyberx_code_fails']) localStorage.removeItem(key)

initSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
