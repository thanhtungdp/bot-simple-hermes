import { THEMES, themeById } from '@simple/brand'
import { LOCALES } from '@simple/i18n'
import { Button, RadioCards, Select, ThemePreview, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { PushCard } from '../notifications/push-card'
import { Card } from './card'
import { ProfileForm } from './profile-form'

const OPTIONS = LOCALES.map(({ id, name }) => ({ value: id, label: name }))

export function ProfileTab() {
  const { t, locale, setLocale } = useLocale()
  const me = useMe()
  const { signOut, patch } = useSession()
  const { busy, run } = useTask()

  const attempt = async (task: () => Promise<unknown>) => {
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const change = (next: typeof locale) =>
    attempt(async () => {
      await api.setLocale(next)
      setLocale(next)
    })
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
      <Card title={t('settings.profile')}>
        <ProfileForm me={me} />
        <div className="mt-6 flex flex-col items-start gap-6 border-t border-line pt-6">
          <div className="w-full">
            <Select
              label={t('common.language')}
              options={OPTIONS}
              value={locale}
              onChange={(next) => void change(next)}
            />
          </div>
          <Button
            variant="secondary"
            icon="signOut"
            loading={busy}
            onClick={() => run(() => attempt(signOut))}
          >
            {t('settings.signOut')}
          </Button>
        </div>
      </Card>
      <PushCard />
      <Card title={t('settings.theme')}>
        <p className="mb-4 text-sm text-muted">{t('settings.themeHint')}</p>
        <div className="flex flex-col gap-5">
          {(['flat', 'liquid'] as const).map((style) => (
            <RadioCards
              key={style}
              label={t(`theme.${style}`)}
              value={theme}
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
