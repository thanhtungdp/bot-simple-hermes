import '@simple/ui-web/styles.css'
import './app/layout.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/app'
import { firstWords } from './app/locale'

const root = document.getElementById('root')
if (!root) throw new Error('Thiếu phần tử #root')
const words = await firstWords()
createRoot(root).render(
  <StrictMode>
    <App words={words} />
  </StrictMode>,
)
