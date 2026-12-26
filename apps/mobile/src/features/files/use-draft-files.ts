import { type LocalFile, type Place, placeKey } from '@simple/chat-core'
import { MAX_FILES_PER_MESSAGE } from '@simple/contracts/limits'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { toast } from '../../ui/toast'
import { type PickedFile, usePickers } from './pick-files'

const NONE: LocalFile[] = []

/** Các file đã chọn mà chưa gửi, và ba cách để chọn thêm. */
export function useDraftFiles(place: Place) {
  const { t } = useLocale()
  const engine = useEngine()
  const pickers = usePickers()
  const key = placeKey(place)
  const files = useChat((state) => state.draftFiles[key]) ?? NONE
  const current = () => engine.store.getState().draftFiles[key] ?? NONE

  const add = (picked: PickedFile[]) => {
    const usable = picked.filter(({ size, name }) => {
      if (size === 0) toast(t('files.empty', { name }))
      return size > 0
    })
    if (usable.length === 0) return
    const all = [
      ...current(),
      ...usable.map(({ uri, type, size, name, width = null, height = null }) =>
        engine.files.add({ uri, type, size }, { name: name.slice(-200), width, height }),
      ),
    ]
    if (all.length > MAX_FILES_PER_MESSAGE) {
      toast(t('files.tooMany', { max: MAX_FILES_PER_MESSAGE }))
      engine.files.drop(all.slice(MAX_FILES_PER_MESSAGE))
    }
    engine.drafts.setFiles(key, all.slice(0, MAX_FILES_PER_MESSAGE))
  }

  return {
    files,
    photos: async () => add(await pickers.photos()),
    camera: async () => add(await pickers.camera()),
    documents: async () => add(await pickers.documents()),
    remove(file: LocalFile) {
      engine.files.drop([file])
      engine.drafts.setFiles(
        key,
        current().filter((item) => item.key !== file.key),
      )
    },
    clear: () => engine.drafts.setFiles(key, []),
  }
}

export type DraftFiles = ReturnType<typeof useDraftFiles>
