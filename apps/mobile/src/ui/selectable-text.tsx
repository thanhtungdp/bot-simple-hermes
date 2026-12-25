import { TextInput } from 'react-native'
import { useLook } from '../state/theme'
import { font, Txt } from './text'

const SPACE = { paddingHorizontal: 22, paddingVertical: 12 }

/** Chữ kéo chọn được từng đoạn. Trên iPhone chỉ ô nhập mới cho kéo, chữ thường thì chép cả khối. */
export function SelectableText({ text }: { text: string }) {
  const look = useLook()
  if (process.env.EXPO_OS !== 'ios') {
    return (
      <Txt selectable style={SPACE}>
        {text}
      </Txt>
    )
  }
  return (
    <TextInput
      multiline
      readOnly
      scrollEnabled={false}
      value={text}
      selectionColor={look.accent}
      style={[font(look, look.reading.size, 400, 1.5), SPACE, { color: look.ink }]}
    />
  )
}
