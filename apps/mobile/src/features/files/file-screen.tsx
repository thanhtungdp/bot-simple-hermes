import { kindOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { fileSize } from '@simple/i18n'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, FlatList, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { hasPdf } from '../../../modules/pdf'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { FileIcon } from '../../ui/file-icon'
import { Txt } from '../../ui/text'
import { ModalToaster } from '../../ui/toast'
import { FileName } from './file-name'
import { PdfFile } from './pdf-file'
import { shareFile } from './share-file'
import { TextFile } from './text-file'
import { useSiblings } from './use-siblings'
import { VideoFile } from './video-file'
import { ZoomImage } from './zoom-image'

const useStyles = makeStyles((look) => ({
  page: { flex: 1, backgroundColor: look.wall },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingBottom: 6,
    backgroundColor: look.surface,
    zIndex: 1,
  },
  words: { flex: 1 },
  body: { flex: 1, overflow: 'hidden' },
  card: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  center: { textAlign: 'center', maxWidth: 360 },
}))

/** Loại chưa xem được trong app thì mở bằng app quen thuộc trên máy, như Excel hay Zalo. */
function OtherFile({ file }: { file: FileInfo }) {
  const { t } = useLocale()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  return (
    <View style={styles.card}>
      <FileIcon name={file.name} mime={file.mime} size={84} />
      <Txt weight={600} style={styles.center}>
        {file.name}
      </Txt>
      <Button loading={busy} onPress={() => run(() => act(() => shareFile(file)))}>
        {t('files.share')}
      </Button>
    </View>
  )
}

function Page(props: {
  file: FileInfo
  width: number
  height: number
  /** Đang nằm trước mắt, không phải trang chờ sẵn ở bên cạnh. */
  active: boolean
  onZoom: (on: boolean) => void
}) {
  const { file, width, height, active, onZoom } = props
  const kind = kindOf(file)
  // PDF có mật khẩu hoặc hỏng thì để app khác mở.
  const [broken, setBroken] = useState(false)
  return (
    <View style={{ width, height }}>
      {kind === 'image' ? (
        <ZoomImage {...file} width={width} height={height} onZoom={onZoom} />
      ) : kind === 'text' || kind === 'markdown' ? (
        <TextFile file={file} markdown={kind === 'markdown'} />
      ) : kind === 'pdf' && hasPdf && !broken ? (
        <PdfFile
          file={file}
          width={width}
          height={height}
          onZoom={onZoom}
          onBroken={() => setBroken(true)}
        />
      ) : kind === 'video' && active ? (
        <VideoFile file={file} />
      ) : (
        <OtherFile file={file} />
      )}
    </View>
  )
}

export function FileScreen() {
  const { id, conversationId = '' } = useLocalSearchParams<{ id: string; conversationId: string }>()
  const { t, locale } = useLocale()
  const act = useAct()
  const { accent } = useLook()
  const styles = useStyles()
  const { top } = useSafeAreaInsets()
  const { files, failed, fromLibrary } = useSiblings(conversationId, id)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [current, setCurrent] = useState(id)
  const [zoomed, setZoomed] = useState(false)
  const { busy, run } = useTask()
  const index = Math.max(
    0,
    files.findIndex((item) => item.file.id === current),
  )
  const file = files[index]?.file
  const place = files[index]?.place
  const go = useGo()
  const canWrite = useMe().permissions.includes('chat.write')
  return (
    <View style={styles.page}>
      <View style={[styles.head, { paddingTop: top + 6 }]}>
        <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} />
        <View style={styles.words}>
          {file && (
            <>
              <FileName name={file.name} />
              <Txt size={12} tone="muted">
                {!fromLibrary && files.length > 1 && `${index + 1}/${files.length} · `}
                {fileSize(file.size, locale)}
              </Txt>
            </>
          )}
        </View>
        {fromLibrary && place && (
          <IconButton
            icon="chat"
            label={t('storage.message')}
            onPress={() => go.leaveFile(place)}
          />
        )}
        {canWrite && (
          <IconButton
            icon="forward"
            label={t('message.forward')}
            disabled={!file}
            onPress={() =>
              file &&
              go.forward({
                kind: 'file',
                id: file.id,
                conversationId: place?.conversationId ?? conversationId,
              })
            }
          />
        )}
        <IconButton
          icon="download"
          label={t('files.share')}
          disabled={!file || busy}
          onPress={() => file && run(() => act(() => shareFile(file)))}
        />
      </View>
      <View style={styles.body} onLayout={({ nativeEvent }) => setBox(nativeEvent.layout)}>
        {file && box.width > 0 ? (
          <FlatList
            // Mở hay gập máy làm khung đổi rộng, nên dựng lại đúng ở file đang xem.
            key={box.width}
            horizontal
            pagingEnabled
            data={files}
            keyExtractor={(item) => item.file.id}
            initialScrollIndex={index}
            getItemLayout={(_, at) => ({ length: box.width, offset: box.width * at, index: at })}
            scrollEnabled={!zoomed}
            showsHorizontalScrollIndicator={false}
            windowSize={3}
            initialNumToRender={1}
            onMomentumScrollEnd={({ nativeEvent }) => {
              const next = files[Math.round(nativeEvent.contentOffset.x / box.width)]
              if (next) setCurrent(next.file.id)
            }}
            renderItem={({ item }) => (
              <Page
                file={item.file}
                {...box}
                active={item.file.id === file.id}
                onZoom={setZoomed}
              />
            )}
          />
        ) : (
          <View style={styles.card}>
            {failed ? (
              <Txt tone="muted" style={styles.center}>
                {t('files.broken')}
              </Txt>
            ) : (
              <ActivityIndicator color={accent} />
            )}
          </View>
        )}
      </View>
      <ModalToaster />
    </View>
  )
}
