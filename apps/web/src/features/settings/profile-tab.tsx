import { LOCALES } from '@simple/i18n'
import { Avatar, Button, Select, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { Card } from './card'

const OPTIONS = LOCALES.map(({ id, name }) => ({ value: id, label: name }))

export function ProfileTab() {
  const { t, locale, setLocale } = useLocale()
  const me = useMe()
  const { signOut } = useSession()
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
  return (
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
  )
}
