import { Button, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'

export function SignOutButton() {
  const { t } = useLocale()
  const { signOut } = useSession()
  const { busy, run } = useTask()
  const leave = () => run(() => signOut().catch((error) => toast(describeError(t, error))))
  return (
    <Button variant="secondary" icon="signOut" loading={busy} onClick={leave}>
      {t('settings.signOut')}
    </Button>
  )
}
