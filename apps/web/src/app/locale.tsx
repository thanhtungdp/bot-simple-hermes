import { createTranslator, detectLocale, type Locale, type Translate } from '@simple/i18n'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'

const KEY = 'simple.locale'

interface LocaleValue {
  locale: Locale
  t: Translate
  setLocale: (locale: Locale) => void
}

const Context = createContext<LocaleValue | null>(null)

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem(KEY)
    return saved === 'vi' || saved === 'en' ? saved : detectLocale(navigator.languages)
  })
  useEffect(() => {
    localStorage.setItem(KEY, locale)
    document.documentElement.lang = locale
  }, [locale])
  const value = useMemo(() => ({ locale, setLocale, t: createTranslator(locale) }), [locale])
  return <Context value={value}>{children}</Context>
}

/** Ngôn ngữ do nơi khác chọn, dùng cho trang nhúng trong app. */
export function FixedLocale({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(
    () => ({ locale, setLocale: () => {}, t: createTranslator(locale) }),
    [locale],
  )
  return <Context value={value}>{children}</Context>
}

export function useLocale(): LocaleValue {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu LocaleProvider')
  return value
}
