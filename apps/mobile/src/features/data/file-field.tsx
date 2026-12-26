import { dataApi, describeError, filesOf } from '@simple/chat-core'
import type { CellValue, Field, FileInfo } from '@simple/contracts'
import { IMAGE_MIME, maxFilesOf } from '@simple/contracts/table-values'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { FileSummary } from '../files/file-summary'
import { type PickedFile, usePickers } from '../files/pick-files'
import { FileThumb, isPicture } from './file-thumb'

const THUMB = 92

const useStyles = makeStyles((look) => ({
  box: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  file: {
    minHeight: 58,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: look.secondary,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  corner: { position: 'absolute', top: 2, right: 2 },
  cross: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.surface,
  },
}))

/** Tải lên từng file rồi mới ghi vào ô một lần, nên lịch sử chỉ có một dòng cho mỗi lần thêm. */
function useCellFiles(props: {
  field: Field
  value: CellValue | undefined
  onChange: (value: CellValue) => void
}) {
  const { t } = useLocale()
  const { field } = props
  const [progress, setProgress] = useState<number | null>(null)
  // Trong lúc tải lên, người khác có thể đã đổi ô này.
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
  })
  const files = filesOf(props.value)
  const single = field.type === 'image'
  const put = (next: FileInfo[]) => latest.current.onChange(next.length > 0 ? next : null)

  const add = async (picked: PickedFile[]) => {
    if (progress !== null) return
    const max = maxFilesOf(field.type)
    const usable = picked.filter(({ type, name }) => {
      const fits = field.type === 'file' || IMAGE_MIME.test(type)
      if (!fits) toast(t('data.notImage', { name }))
      return fits
    })
    const chosen = usable.slice(0, single ? 1 : max - files.length)
    if (usable.length > chosen.length) toast(t('files.tooMany', { max }))
    if (chosen.length === 0) return
    setProgress(0)
    const done: FileInfo[] = []
    for (const [index, { uri, name, type, size }] of chosen.entries()) {
      try {
        done.push(
          await dataApi.uploadFile(
            field.tableId,
            { name: name.slice(-200), mime: type },
            { uri, type, size },
            (part) => setProgress((index + part) / chosen.length),
          ),
        )
      } catch (error) {
        toast(describeError(t, error))
      }
    }
    setProgress(null)
    if (done.length > 0) put(single ? done : [...filesOf(latest.current.value), ...done])
  }
  return {
    files,
    progress,
    add,
    remove: (id: string) => put(files.filter((file) => file.id !== id)),
  }
}

/** Ảnh và file của một ô: bấm để xem, chụp ngay tại chỗ hoặc chọn từ máy, bỏ từng file. */
export function FileField(props: {
  field: Field
  value: CellValue | undefined
  editable: boolean
  onChange: (value: CellValue) => void
}) {
  const { t } = useLocale()
  const go = useGo()
  const act = useAct()
  const styles = useStyles()
  const { muted } = useLook()
  const { field, editable } = props
  const { files, progress, add, remove } = useCellFiles(props)
  const pickers = usePickers()
  const pictures = files.filter(isPicture)
  const others = files.filter((file) => !isPicture(file))
  const busy = progress !== null
  const pick = (choose: () => Promise<PickedFile[]>) => () =>
    void act(async () => add(await choose()))
  const cross = (file: FileInfo) => (
    <Press
      round
      hitSlop={8}
      accessibilityLabel={t('data.removeFile', { name: file.name })}
      onPress={() => remove(file.id)}
    >
      <View style={styles.cross}>
        <Icon name="close" size={15} color={muted} />
      </View>
    </Press>
  )
  return (
    <View style={styles.box}>
      {pictures.length > 0 && (
        <View style={styles.grid}>
          {pictures.map((file) => (
            <View key={file.id}>
              <Press
                accessibilityLabel={t('files.open', { name: file.name })}
                onPress={() => go.looseFile(file.id, files)}
              >
                <FileThumb file={file} size={THUMB} />
              </Press>
              {editable && <View style={styles.corner}>{cross(file)}</View>}
            </View>
          ))}
        </View>
      )}
      {others.map((file) => (
        <Press
          key={file.id}
          accessibilityLabel={t('files.open', { name: file.name })}
          onPress={() => go.looseFile(file.id, files)}
          style={styles.file}
        >
          <FileSummary file={file} />
          {editable && cross(file)}
        </Press>
      ))}
      {busy && (
        <Txt size={14} tone="muted" accessibilityLiveRegion="polite">
          {t('data.uploading', { percent: Math.round(progress * 100) })}
        </Txt>
      )}
      {editable && (
        <View style={styles.buttons}>
          <Button
            small
            variant="secondary"
            icon="camera"
            disabled={busy}
            onPress={pick(() => pickers.camera())}
          >
            {t('files.camera')}
          </Button>
          <Button
            small
            variant="secondary"
            icon="image"
            disabled={busy}
            onPress={pick(() => pickers.pictures(field.type !== 'image'))}
          >
            {t(field.type === 'images' ? 'data.addImages' : 'data.addImage')}
          </Button>
          {field.type === 'file' && (
            <Button
              small
              variant="secondary"
              icon="attach"
              disabled={busy}
              onPress={pick(() => pickers.documents())}
            >
              {t('data.addFiles')}
            </Button>
          )}
        </View>
      )}
    </View>
  )
}
