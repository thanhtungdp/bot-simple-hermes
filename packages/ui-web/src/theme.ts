import { DEFAULT_THEME, type Theme, themeVariables } from '@simple/brand'

export function applyTheme(theme: Theme = DEFAULT_THEME, root = document.documentElement) {
  for (const [name, value] of Object.entries(themeVariables(theme))) {
    root.style.setProperty(name, value)
  }
}
