import { type GalleryItem, kindOf } from '@simple/chat-core'
import type { SharedFile, SharedLink } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { Image } from 'expo-image'
import { openBrowserAsync } from 'expo-web-browser'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { FileSummary } from '../files/file-summary'
import { remoteSource } from '../files/message-files'

const useStyles = makeStyles((look) => ({
  picture: {
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: look.secondary,
  },
  fill: { width: '100%', height: '100%' },
  name: { paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1,
    minHeight: 64,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  link: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  words: { flex: 1 },
}))

/** Danh sách đang xem, để khung xem file lướt được sang file bên cạnh. */
type Among = { among: () => GalleryItem[] }

export function ImageCell({ item, size, among }: Among & { item: SharedFile; size: number }) {
  const { t } = useLocale()
  const go = useGo()
  const { accent } = useLook()
  const styles = useStyles()
  const { file } = item
  return (
    <Press
      accessibilityLabel={t('files.open', { name: file.name })}
      onPress={() => go.file(file.id, item.conversationId, among())}
      style={[styles.picture, { width: size, height: size }]}
    >
      {kindOf(file) === 'video' ? (
        <>
          <Icon name="play" size={28} color={accent} />
          <Txt size={11} tone="muted" numberOfLines={1} style={styles.name}>
            {file.name}
          </Txt>
        </>
      ) : (
        <Image
          source={remoteSource(file.id, file.hasPreview ? '?preview=true' : '')}
          recyclingKey={file.id}
          cachePolicy="memory-disk"
          contentFit="cover"
          transition={120}
          style={styles.fill}
        />
      )}
    </Press>
  )
}

/** Mở lại đúng tin đã gửi mục này. */
function ToMessage({ item }: { item: SharedFile | SharedLink }) {
  const { t } = useLocale()
  const go = useGo()
  return (
    <IconButton
      icon="chat"
      label={t('storage.message')}
      onPress={() => go.message(item, item.seq)}
    />
  )
}

/** Ai gửi, lúc nào, và ở đâu khi đang xem kho chung. */
function useNote({ senderName, createdAt, conversationId }: SharedFile | SharedLink, all: boolean) {
  const { locale } = useLocale()
  const room = useChat((state) =>
    all ? state.conversations.find(({ id }) => id === conversationId)?.title : undefined,
  )
  const place = room && room !== senderName ? [room] : []
  return [senderName, ...place, shortTime(createdAt, locale)].join(' · ')
}

export function FileRow(props: Among & { item: SharedFile; all?: boolean }) {
  const { item, among, all = false } = props
  const { t } = useLocale()
  const go = useGo()
  const styles = useStyles()
  const note = useNote(item, all)
  return (
    <View style={styles.row}>
      <Press
        accessibilityLabel={t('files.open', { name: item.file.name })}
        onPress={() => go.file(item.file.id, item.conversationId, among())}
        style={styles.main}
      >
        <FileSummary file={item.file} note={note} />
      </Press>
      <ToMessage item={item} />
    </View>
  )
}

const hostOf = (url: string) => /^[a-z]+:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url

export function LinkRow({ item, all = false }: { item: SharedLink; all?: boolean }) {
  const act = useAct()
  const { accent } = useLook()
  const styles = useStyles()
  const note = useNote(item, all)
  return (
    <View style={styles.row}>
      <Press
        accessibilityRole="link"
        onPress={() => void act(() => openBrowserAsync(item.url))}
        style={styles.main}
      >
        <View style={styles.link}>
          <Icon name="link" size={18} color={accent} />
        </View>
        <View style={styles.words}>
          <Txt size={15} weight={600} numberOfLines={1}>
            {hostOf(item.url)}
          </Txt>
          <Txt size={12} tone="muted" numberOfLines={1}>
            {item.url}
          </Txt>
          <Txt size={12} tone="muted" numberOfLines={1}>
            {note}
          </Txt>
        </View>
      </Press>
      <ToMessage item={item} />
    </View>
  )
}
