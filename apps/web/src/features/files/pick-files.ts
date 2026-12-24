import { MAX_FILES_PER_MESSAGE } from '@simple/contracts/limits'
import { toast } from '@simple/ui-web'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import type { LocalFile } from '../../store/chat-store'
import { kindOf } from './file-kind'

const NO_FILES: LocalFile[] = []

/** Biết trước kích thước ảnh thì tin chờ gửi và tin đã gửi cao bằng nhau, không bị giật. */
async function measure(file: File): Promise<{ width: number | null; height: number | null }> {
  if (kindOf({ name: file.name, mime: file.type }) !== 'image') return { width: null, height: null }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { width: image.naturalWidth, height: image.naturalHeight }
  } catch {
    return { width: null, height: null }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function useDraftFiles(conversationId: string) {
  const { t } = useLocale()
  const engine = useEngine()
  const files = useChat((state) => state.draftFiles[conversationId]) ?? NO_FILES
  const current = () => engine.store.getState().draftFiles[conversationId] ?? NO_FILES

  return {
    files,
    async add(picked: Iterable<File>) {
      const usable: File[] = []
      for (const file of picked) {
        // Thư mục kéo vào cũng tới dưới dạng một file không có nội dung.
        if (file.size === 0) toast(t('files.empty', { name: file.name }))
        else usable.push(file)
      }
      const measured = await Promise.all(
        usable.map(async (file) =>
          engine.files.add(file, { name: file.name.slice(-200), ...(await measure(file)) }),
        ),
      )
      const all = [...current(), ...measured]
      if (all.length > MAX_FILES_PER_MESSAGE) {
        toast(t('files.tooMany', { max: MAX_FILES_PER_MESSAGE }))
        engine.files.drop(all.slice(MAX_FILES_PER_MESSAGE))
      }
      engine.setDraftFiles(conversationId, all.slice(0, MAX_FILES_PER_MESSAGE))
    },
    remove(file: LocalFile) {
      engine.files.drop([file])
      engine.setDraftFiles(
        conversationId,
        current().filter((item) => item.key !== file.key),
      )
    },
    clear: () => engine.setDraftFiles(conversationId, []),
  }
}

export type DraftFiles = ReturnType<typeof useDraftFiles>
