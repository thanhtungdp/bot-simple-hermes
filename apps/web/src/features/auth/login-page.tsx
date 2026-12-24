import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useLocale } from '../../app/locale'
import { useOrganization } from '../../app/organization'
import { useSession } from '../../app/session'
import { ApiError, api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { FormError } from './form-error'
import { PasswordField } from './password-field'

export function LoginPage() {
  const { t } = useLocale()
  const { me, refresh } = useSession()
  const { organization } = useOrganization()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()
  if (me) return <Navigate to={from ?? '/'} replace />

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.signIn(email.trim(), password)
      await refresh()
    })
  }
  const wrong = error instanceof ApiError && [400, 401].includes(error.status)
  const disabled = error instanceof ApiError && error.status === 403
  const message = wrong
    ? t('login.wrong')
    : disabled
      ? t('login.disabled')
      : error
        ? describeError(t, error)
        : undefined
  return (
    <AuthLayout title={t('login.title')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={setEmail}
        />
        <PasswordField
          label={t('login.password')}
          autoComplete="current-password"
          required
          value={password}
          onChange={setPassword}
        />
        <FormError message={message} />
        <Button type="submit" loading={busy}>
          {t('login.submit')}
        </Button>
        {organization.mail && (
          <Link to="/forgot" className="flex min-h-11 items-center justify-center text-accent">
            {t('forgot.title')}
          </Link>
        )}
      </form>
    </AuthLayout>
  )
}
