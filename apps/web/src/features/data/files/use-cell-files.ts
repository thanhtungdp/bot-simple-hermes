import { dataApi, describeError, filesOf } from '@simple/chat-core'
import type { CellValue, Field, FileInfo } from '@simple/contracts'
import { IMAGE_MIME, maxFilesOf } from '@simple/contracts/table-values'
import { toast } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'

/** Tải file lên rồi mới ghi vào ô một lần, nên lịch sử chỉ có một dòng cho mỗi lần thêm. */
export function useUploadFiles() {
  const { t } = useLocale()
  return async (
    field: Field,
    picked: Iterable<File>,
    { room, onProgress }: { room: number; onProgress?: (part: number) => void },
  ): Promise<FileInfo[]> => {
    const usable: File[] = []
    for (const file of picked) {
      if (file.size === 0) toast(t('files.empty', { name: file.name }))
      else if (field.type !== 'file' && !IMAGE_MIME.test(file.type)) {
        toast(t('data.notImage', { name: file.name }))
      } else usable.push(file)
    }
    if (usable.length > room) toast(t('files.tooMany', { max: maxFilesOf(field.type) }))
    const chosen = usable.slice(0, room)
    const total = chosen.reduce((sum, { size }) => sum + size, 0)
    const done: FileInfo[] = []
    let sent = 0
    for (const file of chosen) {
      const info = { name: file.name.slice(-200), mime: file.type }
      try {
        done.push(
          await dataApi.uploadFile(field.tableId, info, file, (part) =>
            onProgress?.((sent + part * file.size) / total),
          ),
        )
      } catch (error) {
        toast(describeError(t, error))
      }
      sent += file.size
    }
    return done
  }
}

/** Thêm và bỏ file trong một ô. */
export function useCellFiles(props: {
  field: Field
  value: CellValue | undefined
  onChange: (value: CellValue) => void
}) {
  const { field } = props
  const upload = useUploadFiles()
  const [progress, setProgress] = useState<number | null>(null)
  // Trong lúc tải lên, người khác có thể đã đổi ô này.
  const latest = useRef(props)
  latest.current = props
  const files = filesOf(props.value)
  const single = field.type === 'image'

  const put = (next: FileInfo[]) => latest.current.onChange(next.length > 0 ? next : null)
  return {
    files,
    progress,
    add: async (picked: Iterable<File>) => {
      if (progress !== null) return
      setProgress(0)
      const room = maxFilesOf(field.type) - (single ? 0 : files.length)
      const added = await upload(field, picked, { room, onProgress: setProgress })
      setProgress(null)
      if (added.length === 0) return
      put(single ? added : [...filesOf(latest.current.value), ...added])
    },
    remove: (id: string) => put(files.filter((file) => file.id !== id)),
  }
}
