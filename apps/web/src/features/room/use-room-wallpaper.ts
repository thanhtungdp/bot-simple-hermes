import { DEFAULT_READING, themeById, wallpaperById } from '@simple/brand'
import { wallpaperVariables } from '@simple/ui-web'
import { type CSSProperties, useMemo } from 'react'
import { useMe } from '../../app/session'

/** Hình nền riêng của một cuộc trò chuyện đè lên lựa chọn chung. Không chọn riêng thì để trống. */
export function useRoomWallpaper(wallpaper: string | null): CSSProperties | undefined {
  const { theme, reading } = useMe()
  return useMemo(
    () =>
      wallpaper
        ? (wallpaperVariables(
            themeById(theme),
            reading ?? DEFAULT_READING,
            wallpaperById(wallpaper),
          ) as CSSProperties)
        : undefined,
    [wallpaper, theme, reading],
  )
}
