import { Button, TextField } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from './form-error'
import { describeSignInError } from './sign-in-error'

const CODE_LENGTH = 6
const RESEND_SECONDS = 30

/** Nhận mã qua email rồi vào thẳng, không cần mật khẩu. */
export function CodeLogin({
  email,
  onEmail,
  onBack,
}: {
  email: string
  onEmail: (email: string) => void
  onBack: () => void
}) {
  const { t } = useLocale()
  const { refresh } = useSession()
  const [sent, setSent] = useState(false)
  const [wait, setWait] = useState(0)
  const [code, setCode] = useState('')
  const sending = useTask()
  const entering = useTask()

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const send = () =>
    sending.run(async () => {
      await api.sendCode(email.trim())
      setCode('')
      setSent(true)
      setWait(RESEND_SECONDS)
    })
  const enter = (value: string) =>
    entering.run(async () => {
      await api.signInWithCode(email.trim(), value)
      await refresh()
    })
  const type = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH)
    setCode(digits)
    if (digits.length === CODE_LENGTH && digits !== code && !entering.busy) void enter(digits)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void (sent ? enter(code) : send())
  }
  const back = (
    <Button variant="quiet" onClick={sent ? () => setSent(false) : onBack}>
      {t(sent ? 'login.otherEmail' : 'login.usePassword')}
    </Button>
  )
  const sendError = sending.error ? describeError(t, sending.error) : undefined
  if (!sent) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={onEmail}
        />
        <FormError message={sendError} />
        <Button type="submit" loading={sending.busy}>
          {t('login.sendCode')}
        </Button>
        {back}
      </form>
    )
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-muted">{t('login.codeSent', { email: email.trim() })}</p>
      <TextField
        label={t('login.code')}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        value={code}
        onChange={type}
      />
      <FormError message={sendError ?? describeSignInError(t, entering.error, 'code')} />
      <Button type="submit" loading={entering.busy} disabled={code.length < CODE_LENGTH}>
        {t('login.submit')}
      </Button>
      <Button variant="quiet" loading={sending.busy} disabled={wait > 0} onClick={send}>
        {wait > 0 ? t('login.resendIn', { seconds: wait }) : t('login.resend')}
      </Button>
      {back}
    </form>
  )
}
