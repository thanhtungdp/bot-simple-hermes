import { themeById, themesIn } from '@simple/brand'
import { APPEARANCES, api, appearance, describeError, setAppearance } from '@simple/chat-core'
import { LOCALES } from '@simple/i18n'
import { RadioCards, Select, ThemePreview, toast } from '@simple/ui-web'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { useDark } from '../../app/use-dark'
import { Card } from './card'
import { TextCard } from './text-card'
import { WallpaperCards } from './wallpaper-cards'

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
  const dark = useDark()
  const mode = useStore(appearance, (state) => state.mode)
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
  const { wallpaper } = me
  const changeWallpaper = async (next: string) => {
    patch({ wallpaper: next })
    try {
      await api.setWallpaper(next)
    } catch (error) {
      patch({ wallpaper })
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
        <div className="mb-6">
          <Select
            label={t('appearance.title')}
            hint={t('appearance.hint')}
            value={mode}
            options={APPEARANCES.map((value) => ({ value, label: t(`appearance.${value}`) }))}
            onChange={setAppearance}
          />
        </div>
        <p className="mb-4 text-sm text-muted">{t('settings.themeHint')}</p>
        <div className="flex flex-col gap-5">
          {(['flat', 'liquid'] as const).map((style) => (
            <RadioCards
              key={style}
              label={t(`theme.${style}`)}
              value={theme}
              columns={2}
              onChange={(next) => void changeTheme(next)}
              options={themesIn(dark)
                .filter((item) => item.style === style)
                .map((item) => ({
                  value: item.id,
                  label: item.name[locale],
                  preview: <ThemePreview theme={item} />,
                }))}
            />
          ))}
        </div>
      </Card>
      <TextCard />
      <Card title={t('wallpaper.title')}>
        <p className="mb-4 text-sm text-muted">{t('wallpaper.hint')}</p>
        <WallpaperCards value={wallpaper} onChange={(next) => next && void changeWallpaper(next)} />
      </Card>
    </>
  )
}
