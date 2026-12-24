import {
  DEFAULT_READING,
  DEFAULT_THEME,
  type ReadingStyle,
  readingVariables,
  type Theme,
  themeVariables,
  type Wallpaper,
  wallpaperBackground,
  wallpaperById,
} from '@simple/brand'

export function applyTheme(
  theme: Theme = DEFAULT_THEME,
  reading: ReadingStyle = DEFAULT_READING,
  wallpaper: Wallpaper = wallpaperById(undefined),
  root = document.documentElement,
) {
  root.dataset.style = theme.style
  const variables = {
    ...themeVariables(theme),
    ...readingVariables(reading),
    ...wallpaperVariables(theme, reading, wallpaper),
  }
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value)
}

/** Nền rõ là để dễ đọc, nên khi bật thì bỏ mọi hình vẽ. */
export const wallpaperVariables = (theme: Theme, reading: ReadingStyle, wallpaper: Wallpaper) => ({
  '--s-chat-wall': reading.clear ? 'var(--s-wall)' : wallpaperBackground(wallpaper, theme),
})
