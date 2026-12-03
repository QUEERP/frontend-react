import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'

async function enableAssistantMocks() {
  if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MSW === 'true') {
    const { worker } = await import('./mocks/browser')
    return worker.start({
      onUnhandledFrame: 'bypass',
    })
  }
  return undefined
}

enableAssistantMocks()
  .catch((err) => {
    console.warn('[MSW] Failed to start assistant mocks:', err)
  })
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
