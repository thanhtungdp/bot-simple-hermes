import { type Theme, themeVariables } from '@simple/brand'
import type { CSSProperties } from 'react'

/** Khung chat thu nhỏ, vẽ bằng chính màu của theme. */
export function ThemePreview({ theme }: { theme: Theme }) {
  const bubble = 'h-3.5 rounded-[calc(var(--s-bubble-radius)/2.5)]'
  return (
    <span
      aria-hidden="true"
      style={themeVariables(theme) as CSSProperties}
      className="flex h-20 w-32 overflow-hidden rounded-xl border border-line"
    >
      <span className="flex w-5 flex-col items-center gap-1.5 bg-rail pt-2">
        <span className="size-2.5 rounded-sm bg-logo" />
        <span className="size-2.5 rounded-sm bg-rail-active" />
      </span>
      <span className="flex w-9 flex-col gap-1 bg-surface p-1">
        <span className="h-3 rounded bg-selected" />
        <span className="h-3 rounded bg-secondary" />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1.5 bg-wall px-1.5">
        <span className={`${bubble} w-8 bg-bubble-them`} />
        <span className={`${bubble} w-9 self-end bg-bubble-me`} />
        <span className={`${bubble} w-6 bg-bubble-them`} />
      </span>
    </span>
  )
}
