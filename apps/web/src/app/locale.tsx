import {
  type Dictionary,
  detectLocale,
  type Locale,
  type Translate,
  translatorOf,
} from '@simple/i18n'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'

const KEY = 'simple.locale'

interface LocaleValue {
  locale: Locale
  t: Translate
  setLocale: (locale: Locale) => void
}
export type LocaleWords = Pick<LocaleValue, 'locale' | 't'>

export const LocaleContext = createContext<LocaleValue | null>(null)

/** Mỗi ngôn ngữ là một gói riêng, trình duyệt chỉ tải gói đang dùng. */
const LOADERS: Record<Locale, () => Promise<Dictionary>> = {
  vi: async () => (await import('@simple/i18n/vi')).vi,
  en: async () => (await import('@simple/i18n/en')).en,
}
const loadWords = async (locale: Locale): Promise<LocaleWords> => ({
  locale,
  t: translatorOf(await LOADERS[locale]()),
})

/** Gọi trước khi vẽ lần đầu, để không có lúc nào màn hình thiếu chữ. */
export function firstWords(): Promise<LocaleWords> {
  const saved = localStorage.getItem(KEY)
  return loadWords(saved === 'vi' || saved === 'en' ? saved : detectLocale(navigator.languages))
}

export function LocaleProvider({ first, children }: { first: LocaleWords; children: ReactNode }) {
  const [words, setWords] = useState(first)
  const [wanted, setWanted] = useState(first.locale)
  useEffect(() => {
    let stale = false
    // Mất mạng lúc đổi ngôn ngữ thì giữ ngôn ngữ đang dùng.
    const show = (next: LocaleWords) => !stale && setWords(next)
    loadWords(wanted).then(show, () => {})
    return () => {
      stale = true
    }
  }, [wanted])
  useEffect(() => {
    localStorage.setItem(KEY, words.locale)
    document.documentElement.lang = words.locale
  }, [words])
  const setLocale = useCallback((locale: Locale) => setWanted(locale), [])
  return <LocaleContext value={{ ...words, setLocale }}>{children}</LocaleContext>
}

export function useLocale(): LocaleValue {
  const value = useContext(LocaleContext)
  if (!value) throw new Error('Thiếu LocaleProvider')
  return value
}
