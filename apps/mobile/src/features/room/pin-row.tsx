import { textOfPin } from '@simple/chat-core'
import type { BoardItem } from '@simple/contracts'
import { Image } from 'expo-image'
import { memo, type ReactNode } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { FileIcon } from '../../ui/file-icon'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { remoteSource } from '../files/message-files'

/** Mọi dòng cao bằng nhau, để kéo sắp xếp tính được chỗ mà không phải đo. */
export const PIN_ROW = 60

const useStyles = makeStyles((look) => ({
  row: {
    height: PIN_ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 14,
    paddingRight: 12,
  },
  words: { flex: 1 },
  mark: { width: 24, alignItems: 'center' },
  picture: { width: 40, height: 40, borderRadius: 8, backgroundColor: look.secondary },
}))

/** Một tin ghim: loại tin, nội dung một dòng, người gửi, ảnh nhỏ nếu có. */
export const PinRow = memo(function PinRow({
  item,
  before,
  after,
}: {
  item: BoardItem
  before?: ReactNode
  after?: ReactNode
}) {
  const { t } = useLocale()
  const { accent } = useLook()
  const styles = useStyles()
  const { message, createdBy } = item
  const file = message?.files?.[0]
  const picture = file?.mime.startsWith('image/') ? file : undefined
  const name = message?.senderName ?? createdBy?.name
  return (
    <View style={styles.row}>
      {before ?? (
        <View style={styles.mark}>
          {file && !picture ? (
            <FileIcon name={file.name} mime={file.mime} size={26} />
          ) : (
            <Icon name={picture ? 'image' : 'thread'} size={20} color={accent} />
          )}
        </View>
      )}
      <View style={styles.words}>
        <Txt size={15} weight={600} numberOfLines={1}>
          {textOfPin(item, t)}
        </Txt>
        {name && (
          <Txt size={13} tone="muted" numberOfLines={1}>
            {t('board.from', { name })}
          </Txt>
        )}
      </View>
      {picture && (
        <Image
          source={remoteSource(picture.id, picture.hasPreview ? '?preview=true' : '')}
          cachePolicy="memory-disk"
          contentFit="cover"
          recyclingKey={picture.id}
          style={styles.picture}
        />
      )}
      {after}
    </View>
  )
})
