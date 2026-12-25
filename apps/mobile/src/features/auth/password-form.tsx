import { api, describeSignInError } from '@simple/chat-core'
import { openBrowserAsync } from 'expo-web-browser'
import { useState } from 'react'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useSession } from '../../state/session'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Txt } from '../../ui/text'

export function PasswordForm(props: {
  email: string
  onEmail: (email: string) => void
  onCode: () => void
}) {
  const { email, onEmail, onCode } = props
  const { t } = useLocale()
  const { origin, organization, refresh } = useSession()
  const [password, setPassword] = useState('')
  const { busy, error, run } = useTask()
  const submit = () =>
    run(async () => {
      await api.signIn(email.trim(), password)
      await refresh()
    })
  const problem = describeSignInError(t, error, 'password')
  return (
    <>
      <Field
        label={t('login.email')}
        value={email}
        onChangeText={onEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
      />
      <Field
        label={t('login.password')}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        secret
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
      />
      {problem && (
        <Txt tone="danger" accessibilityRole="alert">
          {problem}
        </Txt>
      )}
      <Button onPress={submit} loading={busy} disabled={!email.trim() || !password}>
        {t('login.submit')}
      </Button>
      {organization?.mail && (
        <Button variant="secondary" icon="mail" onPress={onCode}>
          {t('login.withCode')}
        </Button>
      )}
      <Button variant="quiet" small onPress={() => void openBrowserAsync(`${origin}/forgot`)}>
        {t('forgot.link')}
      </Button>
    </>
  )
}
