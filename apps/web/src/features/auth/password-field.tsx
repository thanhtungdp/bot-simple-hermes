import { IconButton, TextField, type TextFieldProps } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'

export function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const { t } = useLocale()
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <IconButton
          icon={visible ? 'eyeOff' : 'eye'}
          label={t(visible ? 'login.hidePassword' : 'login.showPassword')}
          onClick={() => setVisible(!visible)}
        />
      }
    />
  )
}

const MIN_PASSWORD = 10

export function NewPasswordField(props: { value: string; onChange: (value: string) => void }) {
  const { t } = useLocale()
  return (
    <PasswordField
      {...props}
      label={t('login.password')}
      hint={t('setup.passwordHint')}
      autoComplete="new-password"
      required
      minLength={MIN_PASSWORD}
    />
  )
}
