import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SignPage } from './components/SignPage.tsx'

function Root() {
  const [hash, setHash] = useState(() => window.location.hash || '')

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || '')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const isSign =
    /^#\/sign\/([0-9a-fA-F-]{36})$/.test(hash) ||
    /^#\/sign\/p\/.+$/.test(hash)

  if (isSign) return <SignPage route={hash} />
  return <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
