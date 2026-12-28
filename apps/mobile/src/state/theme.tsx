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
import { useDark } from './appearance'
import { useSession } from './session'
import { type Typeface, useTypeface } from './typeface'

export interface Look extends NativeTheme {
  reading: ReadingStyle
  /** Phông chữ của cả app. */
  face: Typeface
  /** Chế độ làm việc: câu trả lời trải rộng trên nền trơn, không có bong bóng. */
  paper?: true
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
  const dark = useDark()
  const paper = wallpaper ?? me?.wallpaper
  const reading = me?.reading ?? DEFAULT_READING
  const face = useTypeface(reading.font)
  const look = useMemo(
    () => ({
      ...nativeTheme(themeById(me?.theme, dark), reading, wallpaperById(paper)),
      reading,
      face,
    }),
    [me?.theme, dark, reading, paper, face],
  )
  return <Context value={look}>{children}</Context>
}

export function useLook(): Look {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu ThemeProvider')
  return value
}

const onSelected = new WeakMap<Look, Look>()

/**
 * Phần nằm trên nền của mục đang chọn. Vài theme dùng nền đậm nên chữ và biểu tượng phải đổi màu
 * theo, giống `row-selected` trên web.
 */
export function OnSelected({ when = true, children }: { when?: boolean; children: ReactNode }) {
  const look = useLook()
  let value = look
  if (when) {
    value = onSelected.get(look) ?? {
      ...look,
      ink: look.selectedInk,
      muted: look.selectedMuted,
      accent: look.selectedAccent,
      onAccent: look.selected,
      secondary: look.selected,
    }
    onSelected.set(look, value)
  }
  return <Context value={value}>{children}</Context>
}

const onPaper = new WeakMap<Look, Look>()

/** Khung chat của chế độ làm việc: nền trơn, tin của mình là một khối xám. */
export function Paper({ when = true, children }: { when?: boolean; children: ReactNode }) {
  const look = useLook()
  let value = look
  if (when) {
    value = onPaper.get(look) ?? {
      ...look,
      paper: true,
      bubbleMe: look.secondary,
      bubbleMeInk: look.ink,
      bubbleEdge: 'transparent',
      fileMe: look.surface,
      wall: look.surface,
      sky: look.surface,
      backdrop: undefined,
      sheet: undefined,
    }
    onPaper.set(look, value)
  }
  return <Context value={value}>{children}</Context>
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
