import type { BoardState, FromBoard, ToBoard } from '@simple/chat-core'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { useAppLook } from '../app-page/app-look'
import * as bridge from '../app-page/bridge'
import { FixedLocale } from '../app-page/fixed-locale'

export const board = createStore<Partial<BoardState>>(() => ({}))
export const post = (message: FromBoard) => bridge.post(message)

function Page({ children }: { children: ReactNode }) {
  const { locale, theme, reading } = useStore(board)
  useAppLook({ theme, reading })
  if (!locale || !theme) return null
  return (
    <FixedLocale locale={locale}>
      <div className="absolute inset-0 flex flex-col overflow-hidden text-ink">{children}</div>
    </FixedLocale>
  )
}

export function openBoard(content: ReactNode) {
  const root = document.getElementById('root')
  if (!root) throw new Error('Thiếu phần tử #root')
  createRoot(root).render(<Page>{content}</Page>)
  bridge.openBridge<ToBoard>(({ state }) => board.setState(state))
}
