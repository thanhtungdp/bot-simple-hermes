import { describeError, kindOf } from '@simple/chat-core'
import type { SharedFile, SharedLink } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { Image } from 'expo-image'
import { openBrowserAsync } from 'expo-web-browser'
import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { FileSummary } from '../files/file-summary'
import { remoteSource } from '../files/message-files'
import type { Source } from './use-pages'

const useStyles = makeStyles((look) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  picture: {
    width: '31.8%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  fill: { width: '100%', height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1,
    minHeight: 58,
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

type Room = { conversationId: string }

export function ImageGrid({ items, conversationId }: Room & { items: SharedFile[] }) {
  const { t } = useLocale()
  const go = useGo()
  const { accent } = useLook()
  const styles = useStyles()
  return (
    <View style={styles.grid}>
      {items.map(({ file }) => (
        <Press
          key={file.id}
          accessibilityLabel={t('files.open', { name: file.name })}
          onPress={() => go.file(file.id, conversationId)}
          style={styles.picture}
        >
          {kindOf(file) === 'video' ? (
            <Icon name="play" size={28} color={accent} />
          ) : (
            <Image
              source={remoteSource(file.id, file.hasPreview ? '?preview=true' : '')}
              cachePolicy="memory-disk"
              contentFit="cover"
              transition={120}
              style={styles.fill}
            />
          )}
        </Press>
      ))}
    </View>
  )
}

/** Mở lại đúng tin đã gửi mục này. */
function ToMessage({ item, conversationId }: Room & { item: Omit<SharedLink, 'url'> }) {
  const { t } = useLocale()
  const go = useGo()
  const { threadId, topicId, seq } = item
  return (
    <IconButton
      icon="chat"
      label={t('storage.message')}
      onPress={() => go.message({ conversationId, threadId, topicId }, seq)}
    />
  )
}

export function FileList({ items, conversationId }: Room & { items: SharedFile[] }) {
  const { t, locale } = useLocale()
  const go = useGo()
  const styles = useStyles()
  return items.map((item) => (
    <View key={item.file.id} style={styles.row}>
      <Press
        accessibilityLabel={t('files.open', { name: item.file.name })}
        onPress={() => go.file(item.file.id, conversationId)}
        style={styles.main}
      >
        <FileSummary
          file={item.file}
          note={`${item.senderName} · ${shortTime(item.createdAt, locale)}`}
        />
      </Press>
      <ToMessage item={item} conversationId={conversationId} />
    </View>
  ))
}

const hostOf = (url: string) => /^[a-z]+:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url

export function LinkList({ items, conversationId }: Room & { items: SharedLink[] }) {
  const { locale } = useLocale()
  const act = useAct()
  const { accent } = useLook()
  const styles = useStyles()
  return items.map((item) => (
    <View key={`${item.messageId}${item.url}`} style={styles.row}>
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
            {item.senderName} · {shortTime(item.createdAt, locale)}
          </Txt>
        </View>
      </Press>
      <ToMessage item={item} conversationId={conversationId} />
    </View>
  ))
}

export function Pages<T>(props: {
  source: Source<T>
  empty: string
  /** Trang thông tin chỉ hiện vài mục đầu, bấm nút này để mở kho đầy đủ. */
  onShowAll?: () => void
  children: (items: T[]) => ReactNode
}) {
  const { t } = useLocale()
  const { accent } = useLook()
  const { items, error, more } = props.source
  if (!items) {
    return error ? (
      <Txt tone="danger">{describeError(t, error)}</Txt>
    ) : (
      <ActivityIndicator color={accent} />
    )
  }
  if (items.length === 0) {
    return (
      <Txt size={14} tone="muted">
        {props.empty}
      </Txt>
    )
  }
  const next = props.onShowAll ?? more
  return (
    <>
      {props.children(items)}
      {next && (
        <Button small variant="secondary" onPress={next}>
          {t(props.onShowAll ? 'storage.all' : 'common.more')}
        </Button>
      )}
    </>
  )
}
