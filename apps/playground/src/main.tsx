import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import MorphLab from './MorphLab'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MorphLab />
  </StrictMode>,
)
