import type { MailSettings } from '@simple/contracts'
import { Button, Spinner, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useOrganization } from '../../app/organization'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PasswordField } from '../auth/password-field'
import { Card } from './card'

const EMPTY: MailSettings = { host: '', port: 587, username: '', from: '' }

function MailForm(props: { saved: MailSettings | null; onDone: () => Promise<void> }) {
  const { t } = useLocale()
  const { saved, onDone } = props
  const [form, setForm] = useState(saved ?? EMPTY)
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()
  const change = (part: Partial<MailSettings>) => setForm({ ...form, ...part })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.saveMail({ ...form, password: password || undefined })
      setPassword('')
      await onDone()
      toast(t('mail.saved'))
    })
  }
  const turnOff = () =>
    run(async () => {
      await api.turnOffMail()
      setForm(EMPTY)
      await onDone()
    })
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <TextField
          label={t('mail.host')}
          placeholder="smtp.gmail.com"
          required
          value={form.host}
          onChange={(host) => change({ host })}
        />
        <TextField
          label={t('mail.port')}
          type="number"
          min={1}
          max={65535}
          required
          value={String(form.port)}
          onChange={(port) => change({ port: Number(port) })}
        />
      </div>
      <TextField
        label={t('mail.from')}
        type="email"
        required
        value={form.from}
        onChange={(from) => change({ from })}
      />
      <TextField
        label={t('mail.username')}
        autoComplete="off"
        value={form.username}
        onChange={(username) => change({ username })}
      />
      <PasswordField
        label={t('mail.password')}
        hint={t(saved ? 'mail.passwordKeep' : 'mail.passwordHint')}
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
      />
      <FormError message={error ? describeError(t, error) : undefined} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {t('mail.save')}
        </Button>
        {saved && (
          <Button variant="quiet" disabled={busy} onClick={turnOff}>
            {t('mail.turnOff')}
          </Button>
        )}
      </div>
    </form>
  )
}

export function MailCard({ onSaved }: { onSaved?: () => void }) {
  const { t } = useLocale()
  const { reload } = useOrganization()
  const [state, setState] = useState<{ settings: MailSettings | null }>()
  const [error, setError] = useState<unknown>()
  const load = async () => {
    try {
      setState(await api.mail())
    } catch (failure) {
      setError(failure)
    }
  }
  // Chỉ tải một lần khi mở
  useEffect(() => void load(), [])
  const done = async () => {
    await Promise.all([load(), reload()])
    onSaved?.()
  }
  return (
    <Card title={t('mail.title')}>
      <p className="mb-4 text-sm text-muted">{t('mail.hint')}</p>
      {error !== undefined && <FormError message={describeError(t, error)} />}
      {!state && error === undefined && <Spinner />}
      {state && <MailForm key={state.settings?.host} saved={state.settings} onDone={done} />}
    </Card>
  )
}
