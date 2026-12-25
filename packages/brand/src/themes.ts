import { darkOf } from './dark'
import { FLAT_THEMES } from './flat'
import { LIQUID_THEMES } from './liquid'
import type { Theme } from './theme-tokens'

export type { Theme, ThemeTokens } from './theme-tokens'

export const THEMES = [...FLAT_THEMES, ...LIQUID_THEMES] as const

export const DEFAULT_THEME: Theme = FLAT_THEMES[0]

export const DARK_THEMES: readonly Theme[] = THEMES.map(darkOf)

/** Mọi theme theo nền sáng hoặc tối. */
export const themesIn = (dark: boolean): readonly Theme[] => (dark ? DARK_THEMES : THEMES)

/** Theme lạ, ví dụ của bản mới hơn, thì dùng theme mặc định. */
export const themeById = (id: string | undefined, dark = false): Theme => {
  const themes = themesIn(dark)
  return themes.find((theme) => theme.id === id) ?? themes[0] ?? DEFAULT_THEME
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** `bubbleMe` thành biến CSS `--s-bubble-me`. */
export const themeVariables = (theme: Theme): Record<string, string> =>
  Object.fromEntries(
    Object.entries(theme.tokens).map(([name, value]) => [`--s-${kebab(name)}`, value]),
  )
