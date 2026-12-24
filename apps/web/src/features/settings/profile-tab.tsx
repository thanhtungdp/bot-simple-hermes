import { THEMES, themeById } from '@simple/brand'
import { LOCALES } from '@simple/i18n'
import { Avatar, Button, RadioCards, Select, ThemePreview, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { PushCard } from '../notifications/push-card'
import { Card } from './card'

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
        <div className="flex items-center gap-4">
          <Avatar name={me.name} size={64} />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{me.name}</p>
            <p className="truncate text-muted">{me.email}</p>
            <p className="text-sm text-muted">{t(`role.${me.role}`)}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-col items-start gap-6">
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
