import type { MessageKey } from '@simple/i18n'
import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { api, type NewAccount } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from './auth-layout'
import { FormError } from './form-error'
import { NewPasswordField } from './password-field'
import { useLinkToken } from './use-link-token'

interface LinkKind {
  title: MessageKey
  lead: MessageKey
  invalid: MessageKey
  newLink: MessageKey
  create: (body: NewAccount) => Promise<unknown>
  next: string
}

const KINDS = {
  /** Người đầu tiên, sau khi cài xong. */
  setup: {
    title: 'setup.title',
    lead: 'setup.lead',
    invalid: 'setup.invalid',
    newLink: 'setup.newLink',
    create: api.setup,
    next: '/settings/agents',
  },
  /** Người được mời vào công ty. */
  join: {
    title: 'join.title',
    lead: 'join.lead',
    invalid: 'link.invalid',
    newLink: 'link.askAgain',
    create: api.join,
    next: '/',
  },
} satisfies Record<string, LinkKind>

export function AccountFromLinkPage({ kind }: { kind: keyof typeof KINDS }) {
  const { title, lead, invalid, newLink, create, next } = KINDS[kind]
  const { t, locale } = useLocale()
  const { refresh } = useSession()
  const navigate = useNavigate()
  const token = useLinkToken()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()

  if (!token) return <AuthLayout title={t(invalid)} lead={t(newLink)} children="" />

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await create({ token, name: name.trim(), email: email.trim(), password, locale })
      await api.signIn(email.trim(), password)
      await refresh()
      navigate(next, { replace: true })
    })
  }
  return (
    <AuthLayout title={t(title)} lead={t(lead)}>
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
        <NewPasswordField value={password} onChange={setPassword} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('setup.submit')}
        </Button>
      </form>
    </AuthLayout>
  )
}
