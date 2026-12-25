import { describeError, isFile, LIBRARY_TABS, type LibraryTab } from '@simple/chat-core'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Txt } from '../../ui/text'
import { FileRow, ImageCell, LinkRow } from '../library/library-items'
import { useLibrary } from '../library/use-library'
import { Section } from './section'

const FEW = { image: 6, file: 3, link: 3 }
const COLUMNS = 3
const GAP = 6

type Room = { conversationId: string }

function Few({ tab, conversationId }: Room & { tab: LibraryTab }) {
  const { t } = useLocale()
  const { accent } = useLook()
  const { items, error } = useLibrary({ tab, conversationId, limit: FEW[tab] })
  const [width, setWidth] = useState(0)
  if (!items) {
    return error ? (
      <Txt tone="danger">{describeError(t, error)}</Txt>
    ) : (
      <ActivityIndicator color={accent} />
    )
  }
  if (items.length === 0) {
    const { empty } = LIBRARY_TABS.find(({ id }) => id === tab) ?? LIBRARY_TABS[0]
    return (
      <Txt size={14} tone="muted">
        {t(empty)}
      </Txt>
    )
  }
  const shown = items.slice(0, FEW[tab])
  const files = shown.filter(isFile)
  const among = () => files
  const size = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS)
  return (
    <>
      {tab === 'image' ? (
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        >
          {width > 0 &&
            files.map((item) => (
              <ImageCell key={item.file.id} item={item} size={size} among={among} />
            ))}
        </View>
      ) : (
        shown.map((item) =>
          isFile(item) ? (
            <FileRow key={item.file.id} item={item} among={among} />
          ) : (
            <LinkRow key={`${item.messageId}${item.url}`} item={item} />
          ),
        )
      )}
      <Button
        small
        variant="secondary"
        onPress={() =>
          router.push({ pathname: '/storage/[id]', params: { id: conversationId, tab } })
        }
      >
        {t('storage.all')}
      </Button>
    </>
  )
}

/** Vài ảnh, file và link mới nhất. Bấm xem tất cả để mở kho lưu trữ. */
export function SharedSections(props: Room) {
  const { t } = useLocale()
  return (
    <>
      <Section title={t('room.images')} icon="image" startOpen>
        <Few tab="image" {...props} />
      </Section>
      <Section title={t('room.files')} icon="file" startOpen>
        <Few tab="file" {...props} />
      </Section>
      <Section title={t('room.links')} icon="link">
        <Few tab="link" {...props} />
      </Section>
    </>
  )
}
