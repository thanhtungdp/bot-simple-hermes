import { api, describeError, describeSignInError } from '@simple/chat-core'
import { useEffect, useState } from 'react'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useSession } from '../../state/session'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Txt } from '../../ui/text'

const CODE_LENGTH = 6
const RESEND_SECONDS = 30

/** Nhận mã qua email rồi vào thẳng, không cần mật khẩu. */
export function CodeForm(props: {
  email: string
  onEmail: (email: string) => void
  onBack: () => void
}) {
  const { email, onEmail, onBack } = props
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
    if (digits.length === CODE_LENGTH && digits !== code) void enter(digits)
  }
  const problem = sending.error
    ? describeError(t, sending.error)
    : describeSignInError(t, entering.error, 'code')
  return (
    <>
      {sent ? (
        <>
          <Txt tone="muted">{t('login.codeSent', { email: email.trim() })}</Txt>
          <Field
            label={t('login.code')}
            value={code}
            onChangeText={type}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoFocus
          />
        </>
      ) : (
        <Field
          label={t('login.email')}
          value={email}
          onChangeText={onEmail}
          onSubmitEditing={send}
          keyboardType="email-address"
          autoComplete="email"
        />
      )}
      {problem && (
        <Txt tone="danger" accessibilityRole="alert">
          {problem}
        </Txt>
      )}
      {sent ? (
        <>
          <Button
            onPress={() => enter(code)}
            loading={entering.busy}
            disabled={code.length < CODE_LENGTH}
          >
            {t('login.submit')}
          </Button>
          <Button variant="quiet" loading={sending.busy} disabled={wait > 0} onPress={send}>
            {wait > 0 ? t('login.resendIn', { seconds: wait }) : t('login.resend')}
          </Button>
        </>
      ) : (
        <Button onPress={send} loading={sending.busy} disabled={!email.trim()}>
          {t('login.sendCode')}
        </Button>
      )}
      <Button variant="quiet" small onPress={sent ? () => setSent(false) : onBack}>
        {t(sent ? 'login.otherEmail' : 'login.usePassword')}
      </Button>
    </>
  )
}
