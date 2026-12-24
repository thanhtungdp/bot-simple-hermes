import '@simple/ui-web/styles.css'
import './app/layout.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/app'

const root = document.getElementById('root')
if (!root) throw new Error('Thiếu phần tử #root')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
