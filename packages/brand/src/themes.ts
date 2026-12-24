import { FLAT_THEMES } from './flat'
import { LIQUID_THEMES } from './liquid'
import type { Theme } from './theme-tokens'

export type { Theme, ThemeTokens } from './theme-tokens'

export const THEMES = [...FLAT_THEMES, ...LIQUID_THEMES] as const

export const DEFAULT_THEME: Theme = FLAT_THEMES[0]

/** Theme lạ, ví dụ của bản mới hơn, thì dùng theme mặc định. */
export const themeById = (id: string | undefined): Theme =>
  THEMES.find((theme) => theme.id === id) ?? DEFAULT_THEME

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** `bubbleMe` thành biến CSS `--s-bubble-me`. */
export const themeVariables = (theme: Theme): Record<string, string> =>
  Object.fromEntries(
    Object.entries(theme.tokens).map(([name, value]) => [`--s-${kebab(name)}`, value]),
  )
