import {
  DEFAULT_READING,
  DEFAULT_THEME,
  type ReadingStyle,
  readingVariables,
  type Theme,
  themeVariables,
} from '@simple/brand'

export function applyTheme(
  theme: Theme = DEFAULT_THEME,
  reading: ReadingStyle = DEFAULT_READING,
  root = document.documentElement,
) {
  root.dataset.style = theme.style
  const variables = { ...themeVariables(theme), ...readingVariables(reading) }
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value)
}
