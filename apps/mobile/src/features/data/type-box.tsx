import type { Field } from '@simple/contracts'
import { useState } from 'react'
import type { KeyboardTypeOptions } from 'react-native'
import { TextInput } from 'react-native'
import { makeStyles, useLook } from '../../state/theme'
import { font, MAX_SCALE } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  box: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: look.fieldLine,
    backgroundColor: look.field,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: look.ink,
  },
  bad: { borderColor: look.danger },
}))

/** Bàn phím số của iPhone không có dấu trừ, nên dùng bàn phím số kèm dấu. */
const NUMBERS: KeyboardTypeOptions =
  process.env.EXPO_OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'
const KEYBOARDS: Partial<Record<Field['type'], KeyboardTypeOptions>> = {
  number: NUMBERS,
  money: NUMBERS,
  phone: 'phone-pad',
}

/**
 * Ô gõ chữ cho một cột. Điện thoại tự giữ chữ, app chỉ nghe theo, để bộ gõ tiếng Việt không nhảy
 * dấu. `start` đổi thì nơi gọi đổi `key` để dựng lại ô.
 */
export function TypeBox(props: {
  field: Pick<Field, 'type'>
  label: string
  start: string
  /** Chữ thay vào lúc bấm vào ô, như số không còn dấu phân cách. */
  typing?: string
  bad?: boolean
  placeholder?: string
  onText: (text: string) => void
  onDone?: () => void
}) {
  const look = useLook()
  const styles = useStyles()
  const { field, label, start, typing = start, bad, placeholder, onText, onDone } = props
  const [first] = useState(start)
  const swaps = typing !== start
  const [text, setText] = useState(start)
  return (
    <TextInput
      {...(swaps ? { value: text } : { defaultValue: first })}
      multiline={field.type === 'text'}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={look.muted}
      selectionColor={look.accent}
      keyboardType={KEYBOARDS[field.type] ?? 'default'}
      maxFontSizeMultiplier={MAX_SCALE}
      onChangeText={(next) => {
        setText(next)
        onText(next)
      }}
      onFocus={() => swaps && text === start && setText(typing)}
      onBlur={() => {
        if (swaps && text === typing) setText(start)
        onDone?.()
      }}
      style={[font(look, 16, 400, 1.3), styles.box, bad && styles.bad]}
    />
  )
}
