import { createTranslator, type Locale } from '@simple/i18n'
import { type ReactNode, useMemo } from 'react'
import { LocaleContext } from '../app/locale'

/** Ngôn ngữ do app chọn. Trang này là một file duy nhất nên có sẵn mọi ngôn ngữ. */
export function FixedLocale({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(
    () => ({ locale, setLocale: () => {}, t: createTranslator(locale) }),
    [locale],
  )
  return <LocaleContext value={value}>{children}</LocaleContext>
}
