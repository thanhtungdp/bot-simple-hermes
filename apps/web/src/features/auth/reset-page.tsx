import { Button, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { FormError } from './form-error'
import { NewPasswordField } from './password-field'
import { useLinkToken } from './use-link-token'

export function ResetPage() {
  const { t } = useLocale()
  const { refresh } = useSession()
  const navigate = useNavigate()
  const token = useLinkToken()
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()

  if (!token) {
    return <AuthLayout title={t('link.invalid')} lead={t('link.askAgain')} children="" />
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.resetPassword(token, password)
      toast(t('reset.done'))
      await refresh()
      navigate('/login', { replace: true })
    })
  }
  return (
    <AuthLayout title={t('reset.title')} lead={t('reset.lead')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <NewPasswordField value={password} onChange={setPassword} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('common.save')}
        </Button>
      </form>
    </AuthLayout>
  )
}
