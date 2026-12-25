import { BRAND_NAME } from '@simple/brand'
import { NetworkError } from '@simple/chat-core'
import { useState } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useSession } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Logo } from '../../ui/logo'
import { Txt } from '../../ui/text'
import { originOf } from './address'
import { CodeForm } from './code-form'
import { PasswordForm } from './password-form'

const useStyles = makeStyles((look) => ({
  page: { flex: 1, backgroundColor: look.surface },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  form: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 18 },
  head: { alignItems: 'center', gap: 10, marginBottom: 14 },
  center: { textAlign: 'center' },
}))

function ServerForm({ onDone }: { onDone: () => void }) {
  const { t } = useLocale()
  const { origin, connect } = useSession()
  const [address, setAddress] = useState(origin.replace(/^https:\/\//, ''))
  const { busy, error, run } = useTask()
  const target = originOf(address)
  const submit = () =>
    run(async () => {
      if (!target) return
      await connect(target)
      onDone()
    })
  return (
    <>
      <Field
        label={t('server.label')}
        hint={t('server.hint')}
        placeholder={t('server.placeholder')}
        value={address}
        onChangeText={setAddress}
        onSubmitEditing={submit}
        keyboardType="url"
        returnKeyType="next"
        textContentType="URL"
      />
      {error !== undefined && (
        <Txt tone="danger" accessibilityRole="alert">
          {t(error instanceof NetworkError ? 'server.unreachable' : 'server.notSimple')}
        </Txt>
      )}
      <Button onPress={submit} loading={busy} disabled={!target}>
        {t('server.next')}
      </Button>
    </>
  )
}

/** Khoảng trống dưới ô đang gõ, đủ để dòng gợi ý và nút bấm luôn nằm trên bàn phím. */
const ROOM_FOR_BUTTON = 132

/** Chọn máy chủ một lần, sau đó chỉ còn email và mật khẩu. */
export function LoginScreen() {
  const { t } = useLocale()
  const { origin, organization } = useSession()
  const { top, bottom } = useSafeAreaInsets()
  const styles = useStyles()
  const [step, setStep] = useState<'server' | 'password' | 'code'>(origin ? 'password' : 'server')
  const [email, setEmail] = useState('')
  const name = (step !== 'server' && organization?.name) || BRAND_NAME
  const title = {
    server: 'server.title',
    password: 'login.title',
    code: 'login.codeTitle',
  } as const
  return (
    <KeyboardAwareScrollView
      bottomOffset={ROOM_FOR_BUTTON}
      style={styles.page}
      contentContainerStyle={[styles.scroll, { paddingTop: top + 24, paddingBottom: bottom + 24 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>
        <View style={styles.head}>
          <Logo size={72} />
          <Txt size={26} weight={700} style={styles.center}>
            {name}
          </Txt>
          <Txt tone="muted" style={styles.center}>
            {t(title[step])}
          </Txt>
        </View>
        {step === 'server' && <ServerForm onDone={() => setStep('password')} />}
        {step === 'password' && (
          <PasswordForm email={email} onEmail={setEmail} onCode={() => setStep('code')} />
        )}
        {step === 'code' && (
          <CodeForm email={email} onEmail={setEmail} onBack={() => setStep('password')} />
        )}
        {step !== 'server' && (
          <Button variant="quiet" small onPress={() => setStep('server')}>
            {`${origin.replace(/^https?:\/\//, '')} · ${t('server.change')}`}
          </Button>
        )}
      </View>
    </KeyboardAwareScrollView>
  )
}
