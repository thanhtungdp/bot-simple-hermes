import { THEMES, themeById } from '@simple/brand'
import { LOCALES } from '@simple/i18n'
import { RadioCards, Select, ThemePreview, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { Card } from './card'

const OPTIONS = LOCALES.map(({ id, name }) => ({ value: id, label: name }))

export function ThemeTab() {
  const { t, locale, setLocale } = useLocale()
  const me = useMe()
  const { patch } = useSession()

  const change = async (next: typeof locale) => {
    try {
      await api.setLocale(next)
      setLocale(next)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const theme = themeById(me.theme).id
  /** Đổi màu ngay, lưu không được thì trả lại màu cũ. */
  const changeTheme = async (next: string) => {
    patch({ theme: next })
    try {
      await api.setTheme(next)
    } catch (error) {
      patch({ theme })
      toast(describeError(t, error))
    }
  }
  return (
    <>
      <Card title={t('common.language')}>
        <Select
          label={t('settings.languageHint')}
          options={OPTIONS}
          value={locale}
          onChange={(next) => void change(next)}
        />
      </Card>
      <Card title={t('settings.theme')}>
        <p className="mb-4 text-sm text-muted">{t('settings.themeHint')}</p>
        <div className="flex flex-col gap-5">
          {(['flat', 'liquid'] as const).map((style) => (
            <RadioCards
              key={style}
              label={t(`theme.${style}`)}
              value={theme}
              columns={2}
              onChange={(next) => void changeTheme(next)}
              options={THEMES.filter((item) => item.style === style).map((item) => ({
                value: item.id,
                label: item.name[locale],
                preview: <ThemePreview theme={item} />,
              }))}
            />
          ))}
        </div>
      </Card>
    </>
  )
}
