import { api } from '@simple/chat-core'
import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { CodeLogin } from './code-login'
import { FormError } from './form-error'
import { OtherWays } from './other-ways'
import { PasswordField } from './password-field'
import { describeReturn, describeSignInError, type SignInWay } from './sign-in-error'

export function LoginPage() {
  const { t } = useLocale()
  const { me, refresh } = useSession()
  const { state, search } = useLocation()
  const next = (state as { from?: string } | null)?.from ?? '/'
  const [way, setWay] = useState<SignInWay>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()
  if (me) return <Navigate to={next} replace />

  if (way === 'code') {
    return (
      <AuthLayout title={t('login.codeTitle')}>
        <CodeLogin email={email} onEmail={setEmail} onBack={() => setWay('password')} />
      </AuthLayout>
    )
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.signIn(email.trim(), password)
      await refresh()
    })
  }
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
          aside={
            <Link
              to="/forgot"
              className="flex min-h-9 items-center text-sm font-semibold text-accent"
            >
              {t('forgot.link')}
            </Link>
          }
        />
        <FormError
          message={describeSignInError(t, error, 'password') ?? describeReturn(t, search)}
        />
        <Button type="submit" loading={busy}>
          {t('login.submit')}
        </Button>
      </form>
      <OtherWays next={next} onCode={() => setWay('code')} />
    </AuthLayout>
  )
}
