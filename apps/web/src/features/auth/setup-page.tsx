import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { FormError } from './form-error'
import { PasswordField } from './password-field'

const MIN_PASSWORD = 10

/** Mã thiết lập nằm sau dấu # nên không đi vào log của máy chủ hay proxy. */
export function SetupPage() {
  const { t, locale } = useLocale()
  const { refresh } = useSession()
  const navigate = useNavigate()
  const [token] = useState(() => location.hash.slice(1))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()

  if (!token) return <AuthLayout title={t('setup.invalid')} lead={t('setup.newLink')} children="" />

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.setup({ token, name: name.trim(), email: email.trim(), password, locale })
      await api.signIn(email.trim(), password)
      await refresh()
      navigate('/settings/agents', { replace: true })
    })
  }
  return (
    <AuthLayout title={t('setup.title')} lead={t('setup.lead')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('setup.name')}
          autoComplete="name"
          required
          maxLength={80}
          value={name}
          onChange={setName}
        />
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
          hint={t('setup.passwordHint')}
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          value={password}
          onChange={setPassword}
        />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('setup.submit')}
        </Button>
      </form>
    </AuthLayout>
  )
}
