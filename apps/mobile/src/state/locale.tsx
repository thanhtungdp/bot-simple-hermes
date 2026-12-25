import { createTranslator, detectLocale, type Locale, type Translate } from '@simple/i18n'
import { getLocales } from 'expo-localization'
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'

const KEY = 'simple.locale'

interface LocaleValue {
  locale: Locale
  t: Translate
  setLocale: (locale: Locale) => void
}

const Context = createContext<LocaleValue | null>(null)

const initial = (): Locale => {
  const saved = localStorage.getItem(KEY)
  if (saved === 'vi' || saved === 'en') return saved
  return detectLocale(getLocales().map(({ languageTag }) => languageTag))
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setState] = useState(initial)
  const value = useMemo(
    () => ({
      locale,
      t: createTranslator(locale),
      setLocale: (next: Locale) => {
        localStorage.setItem(KEY, next)
        setState(next)
      },
    }),
    [locale],
  )
  return <Context value={value}>{children}</Context>
}

export function useLocale(): LocaleValue {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu LocaleProvider')
  return value
}
