import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { TextInput, View } from 'react-native'
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { IconButton } from './button'
import { font, MAX_SCALE, Txt } from './text'

const useStyles = makeStyles((look) => ({
  box: {
    minHeight: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: look.fieldLine,
    backgroundColor: look.field,
    flexDirection: 'row',
    alignItems: 'center',
  },
  focused: { borderColor: look.accent, borderWidth: 2 },
  input: { flex: 1, paddingHorizontal: 16, paddingVertical: 12, color: look.ink },
}))

export function Field({
  label,
  hint,
  secret,
  bare,
  aside,
  ...input
}: ComponentProps<typeof TextInput> & {
  label: string
  hint?: string
  secret?: boolean
  /** Không hiện tên ô, dùng khi nhiều ô nằm chung một tên. Trình đọc màn hình vẫn đọc. */
  bare?: boolean
  /** Nút nằm trong ô, ở cuối. */
  aside?: ReactNode
}) {
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  const id = useId()
  const [focused, setFocused] = useState(false)
  const [shown, setShown] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      {!bare && (
        <Txt nativeID={id} size={14} weight={600}>
          {label}
        </Txt>
      )}
      <View style={[styles.box, focused && styles.focused]}>
        <TextInput
          accessibilityLabelledBy={id}
          accessibilityLabel={label}
          maxFontSizeMultiplier={MAX_SCALE}
          placeholderTextColor={look.muted}
          selectionColor={look.accent}
          autoCapitalize="none"
          autoCorrect={false}
          {...input}
          secureTextEntry={secret && !shown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[font(look, 16, 400, 1.3), styles.input]}
        />
        {secret && (
          <IconButton
            icon={shown ? 'eyeOff' : 'eye'}
            label={t(shown ? 'login.hidePassword' : 'login.showPassword')}
            onPress={() => setShown(!shown)}
          />
        )}
        {aside}
      </View>
      {hint && (
        <Txt size={13} tone="muted">
          {hint}
        </Txt>
      )}
    </View>
  )
}
