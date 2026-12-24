import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../app/locale'
import { useOrganization } from '../../app/organization'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { FormError } from './form-error'

export function ForgotPage() {
  const { t } = useLocale()
  const { organization } = useOrganization()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useTask()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.forgotPassword(email.trim())
      setSent(true)
    })
  }
  const back = (
    <Link to="/login" className="flex min-h-11 items-center justify-center text-accent">
      {t('forgot.back')}
    </Link>
  )
  if (!organization.mail)
    return <AuthLayout title={t('forgot.title')} lead={t('forgot.askAdmin')} children={back} />
  if (sent)
    return <AuthLayout title={t('forgot.sent')} lead={t('forgot.sentHint')} children={back} />
  return (
    <AuthLayout title={t('forgot.title')} lead={t('forgot.lead')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={setEmail}
        />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('forgot.submit')}
        </Button>
        {back}
      </form>
    </AuthLayout>
  )
}
