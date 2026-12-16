import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const App = import.meta.env.MODE === 'cpanel-temporary'
  ? (await import('./features/public-site/TemporaryPublicApp')).TemporaryPublicApp
  : (await import('./App.tsx')).default

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
