import {
  DEFAULT_READING,
  type NativeTheme,
  nativeTheme,
  type ReadingStyle,
  themeById,
  wallpaperById,
} from '@simple/brand'
import { createContext, type ReactNode, useContext, useMemo } from 'react'
import { type ImageStyle, StyleSheet, type TextStyle, type ViewStyle } from 'react-native'
import { useSession } from './session'

export interface Look extends NativeTheme {
  reading: ReadingStyle
}

const Context = createContext<Look | null>(null)

/** Theme, cỡ chữ và hình nền theo lựa chọn của người dùng, giống hệt trên web. */
export function ThemeProvider({
  wallpaper,
  children,
}: {
  /** Hình nền riêng của một cuộc trò chuyện. */
  wallpaper?: string | null
  children: ReactNode
}) {
  const { me } = useSession()
  const paper = wallpaper ?? me?.wallpaper
  const reading = me?.reading ?? DEFAULT_READING
  const look = useMemo(
    () => ({ ...nativeTheme(themeById(me?.theme), reading, wallpaperById(paper)), reading }),
    [me?.theme, reading, paper],
  )
  return <Context value={look}>{children}</Context>
}

export function useLook(): Look {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu ThemeProvider')
  return value
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>

/** Mỗi theme chỉ dựng bộ kiểu một lần, mọi dòng tin dùng chung. */
export function makeStyles<const T extends Styles>(build: (look: Look) => T): () => T {
  const made = new WeakMap<Look, T>()
  return () => {
    const look = useLook()
    const known = made.get(look)
    if (known) return known
    const next = StyleSheet.create(build(look)) as T
    made.set(look, next)
    return next
  }
}
