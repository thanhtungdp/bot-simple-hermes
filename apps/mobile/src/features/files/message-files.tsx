import { contentUrl, type FileSource, kindOf, type LocalFile } from '@simple/chat-core'
import type { FileInfo, Message } from '@simple/contracts'
import { Image, type ImageSource } from 'expo-image'
import { type ReactNode, useEffect, useState } from 'react'
import { View } from 'react-native'
import { useGo } from '../../lib/go'
import { authHeaders, serverOrigin } from '../../lib/server'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { VoicePlayer } from '../voice/voice-player'
import { FileSummary } from './file-summary'

const MAX_WIDTH = 260
const MAX_HEIGHT = 340

const useStyles = makeStyles((look) => ({
  stack: { gap: 6, maxWidth: '100%', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, width: MAX_WIDTH, maxWidth: '100%' },
  picture: { borderRadius: 12, overflow: 'hidden', backgroundColor: look.secondary },
  cell: { width: (MAX_WIDTH - 4) / 2, maxWidth: '49%', aspectRatio: 1 },
  fill: { width: '100%', height: '100%' },
  file: {
    width: MAX_WIDTH,
    maxWidth: '100%',
    minHeight: 56,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    backgroundColor: look.fileThem,
  },
  mine: { backgroundColor: look.fileMe },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: look.line,
  },
  part: { height: 4, backgroundColor: look.accent },
}))

/** Chừa đúng chỗ theo kích thước ảnh, để danh sách không nhảy khi ảnh tải xong. */
function boxOf({ width, height }: { width: number | null; height: number | null }) {
  if (!width || !height) return { width: MAX_WIDTH, aspectRatio: 4 / 3 }
  const shown = Math.max(96, Math.min(MAX_WIDTH, width, (MAX_HEIGHT * width) / height))
  return { width: shown, aspectRatio: width / height }
}

type Shown = Pick<LocalFile, 'name' | 'mime' | 'size' | 'width' | 'height'>

function Tiles<T extends Shown>(props: {
  files: T[]
  mine: boolean
  keyOf: (file: T) => string
  image: (file: T) => ReactNode
  onOpen?: (file: T) => void
  overlay?: (file: T) => ReactNode
}) {
  const { files, mine, keyOf, image, onOpen, overlay } = props
  const { t } = useLocale()
  const styles = useStyles()
  const images = files.filter((file) => kindOf(file) === 'image')
  const others = files.filter((file) => kindOf(file) !== 'image')
  if (files.length === 0) return null
  const tile = (file: T) => ({
    disabled: !onOpen,
    accessibilityLabel: t('files.open', { name: file.name }),
    onPress: onOpen && (() => onOpen(file)),
  })
  return (
    <View style={styles.stack}>
      {images.length > 0 && (
        <View style={images.length > 1 && styles.grid}>
          {images.map((file) => (
            <Press
              key={keyOf(file)}
              {...tile(file)}
              style={[
                styles.picture,
                images.length > 1 ? styles.cell : boxOf(file),
                { maxWidth: images.length > 1 ? '49%' : '100%' },
              ]}
            >
              {image(file)}
              {overlay?.(file)}
            </Press>
          ))}
        </View>
      )}
      {others.map((file) => (
        <Press key={keyOf(file)} {...tile(file)} style={[styles.file, mine && styles.mine]}>
          <FileSummary file={file} />
          {overlay?.(file)}
        </Press>
      ))}
    </View>
  )
}

export const remoteSource = (id: string, query = ''): ImageSource => ({
  uri: serverOrigin() + contentUrl(id, query),
  headers: authHeaders(),
  cacheKey: `${id}${query}`,
})

/** File trong tin đã gửi, bấm vào để xem. */
export function MessageFiles({ message, mine }: { message: Message; mine: boolean }) {
  const go = useGo()
  const styles = useStyles()
  const { files, conversationId } = message
  return (
    <>
      {files.map((file) => file.duration && <VoicePlayer key={file.id} file={file} mine={mine} />)}
      <Tiles<FileInfo>
        files={files.filter(({ duration }) => !duration)}
        keyOf={(file) => file.id}
        mine={mine}
        onOpen={(file) => go.file(file.id, conversationId)}
        image={(file) => (
          <Image
            source={remoteSource(file.id, file.hasPreview ? '?preview=true' : '')}
            recyclingKey={file.id}
            cachePolicy="memory-disk"
            contentFit="cover"
            transition={120}
            style={styles.fill}
          />
        )}
      />
    </>
  )
}

function useLocalUri(key: string): string | undefined {
  const engine = useEngine()
  const [uri, setUri] = useState<string>()
  useEffect(() => {
    let made = ''
    void engine.files.read(key).then((file?: FileSource) => {
      if (!file) return
      if ('uri' in file) return setUri(file.uri)
      made = URL.createObjectURL(file)
      setUri(made)
    })
    return () => {
      if (made) URL.revokeObjectURL(made)
    }
  }, [engine, key])
  return uri
}

export function LocalImage({ file }: { file: LocalFile }) {
  const styles = useStyles()
  const uri = useLocalUri(file.key)
  return uri ? <Image source={{ uri }} contentFit="cover" style={styles.fill} /> : null
}

function UploadBar({ file }: { file: LocalFile }) {
  const styles = useStyles()
  const part = useChat((state) => state.uploads[file.key]) ?? 0
  return (
    <View style={styles.bar}>
      <View style={[styles.part, { width: `${(file.uploadedId ? 1 : part) * 100}%` }]} />
    </View>
  )
}

/** File trong tin đang chờ gửi, đọc từ bản trên máy. */
export const PendingFiles = ({ files }: { files: LocalFile[] }) => (
  <Tiles
    files={files}
    mine
    keyOf={(file) => file.key}
    image={(file) => <LocalImage file={file} />}
    overlay={(file) => <UploadBar file={file} />}
  />
)
