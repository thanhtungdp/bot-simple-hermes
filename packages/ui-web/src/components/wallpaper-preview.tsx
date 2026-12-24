import { type Theme, type Wallpaper, wallpaperBackground } from '@simple/brand'
import type { CSSProperties } from 'react'

/** Một góc khung chat với hình nền này, vẽ bằng màu của theme đang dùng. */
export function WallpaperPreview({ wallpaper, theme }: { wallpaper: Wallpaper; theme: Theme }) {
  const wall = {
    '--s-wall': theme.previewWall ?? theme.tokens.wall,
    '--s-chat-wall': wallpaperBackground(wallpaper, theme, 0.5),
  } as CSSProperties
  const bubble = 'h-3.5 rounded-[calc(var(--s-bubble-radius)/2.5)]'
  return (
    <span
      aria-hidden="true"
      style={wall}
      className="block h-20 w-full overflow-hidden rounded-xl border border-line wall-sample"
    >
      <span className="chat-wall-sample flex h-full flex-col justify-center gap-2 px-2.5">
        <span className={`${bubble} w-3/5 bg-bubble-them`} />
        <span className={`${bubble} bubble-me w-1/2 self-end`} />
      </span>
    </span>
  )
}
