import { type Theme, themeVariables, wallpaperBackground, wallpaperById } from '@simple/brand'
import type { CSSProperties } from 'react'
import { cx } from '../cx'

/** Khung chat thu nhỏ, vẽ bằng chính màu của theme. */
export function ThemePreview({ theme }: { theme: Theme }) {
  const bubble = 'h-3.5 rounded-[calc(var(--s-bubble-radius)/2.5)]'
  const liquid = theme.style === 'liquid'
  // Ô nhỏ không cần kính mờ thật, chỉ cần mảng sáng trong suốt.
  const pane = 'rounded-md border border-(--s-pane-edge) [background:var(--s-pane)]'
  const variables: Record<string, string> = {
    ...themeVariables(theme),
    '--s-wall': theme.previewWall ?? theme.tokens.wall,
    '--s-chat-wall': wallpaperBackground(wallpaperById(undefined), theme, 0.4),
  }
  return (
    <span
      aria-hidden="true"
      style={variables as CSSProperties}
      className={cx(
        'flex h-20 w-32 overflow-hidden rounded-xl border border-line',
        liquid && 'wall-sample gap-1 p-1',
      )}
    >
      <span className={cx('flex w-5 flex-col items-center gap-1.5 pt-2', liquid ? pane : 'rail')}>
        <span className="size-2.5 rounded-sm bg-logo" />
        <span className="size-2.5 rounded-sm bg-rail-active" />
      </span>
      <span className={cx('flex w-9 flex-col gap-1 p-1', liquid ? pane : 'bg-surface')}>
        <span className="h-3 rounded bg-selected" />
        <span className="h-3 rounded bg-secondary" />
      </span>
      <span className="chat-wall-sample flex flex-1 flex-col justify-center gap-1.5 px-1.5">
        <span className={`${bubble} w-8 bg-bubble-them`} />
        <span className={`${bubble} bubble-me w-9 self-end`} />
        <span className={`${bubble} w-6 bg-bubble-them`} />
      </span>
    </span>
  )
}
