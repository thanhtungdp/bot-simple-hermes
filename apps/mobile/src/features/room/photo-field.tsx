import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import { launchImageLibraryAsync } from 'expo-image-picker'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Txt } from '../../ui/text'

const AVATAR_PX = 512

const useStyles = makeStyles(() => ({
  field: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  side: { flex: 1, gap: 8 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}))

/** Mở thư viện ảnh, cắt vuông rồi thu nhỏ ngay trên máy cho gửi nhanh. */
async function pickSquare(): Promise<string | undefined> {
  const { assets } = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
  })
  const uri = assets?.[0]?.uri
  if (!uri) return
  const small = await manipulateAsync(uri, [{ resize: { width: AVATAR_PX } }], {
    base64: true,
    compress: 0.85,
    format: SaveFormat.JPEG,
  })
  return small.base64
}

/** Đổi hoặc bỏ ảnh đại diện. Lưu ngay khi chọn xong. */
export function PhotoField(props: {
  hint?: string
  preview: ReactNode
  hasPhoto: boolean
  onSave: (base64: string | null) => Promise<unknown>
}) {
  const { t } = useLocale()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const { hasPhoto, onSave } = props
  const pick = async () => {
    const image = await pickSquare()
    if (image) await onSave(image)
  }
  return (
    <View style={styles.field}>
      {props.preview}
      <View style={styles.side}>
        {props.hint && (
          <Txt size={13} tone="muted">
            {props.hint}
          </Txt>
        )}
        <View style={styles.buttons}>
          <Button small variant="secondary" loading={busy} onPress={() => run(() => act(pick))}>
            {t(hasPhoto ? 'image.change' : 'image.choose')}
          </Button>
          {hasPhoto && (
            <Button
              small
              variant="quiet"
              disabled={busy}
              onPress={() => run(() => act(() => onSave(null)))}
            >
              {t('image.remove')}
            </Button>
          )}
        </View>
      </View>
    </View>
  )
}
