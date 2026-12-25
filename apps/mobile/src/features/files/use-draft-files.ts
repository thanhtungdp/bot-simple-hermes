import { type LocalFile, type Place, placeKey } from '@simple/chat-core'
import { MAX_FILES_PER_MESSAGE } from '@simple/contracts/limits'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { toast } from '../../ui/toast'

const NONE: LocalFile[] = []

interface Picked {
  uri: string
  name: string
  type: string
  size: number
  width?: number | null
  height?: number | null
}

const nameOf = (uri: string) => decodeURIComponent(uri.slice(uri.lastIndexOf('/') + 1))

const fromPicker = ({ assets }: ImagePicker.ImagePickerResult): Picked[] =>
  (assets ?? []).map(({ uri, fileName, mimeType, fileSize, width, height, type }) => ({
    uri,
    name: fileName ?? nameOf(uri),
    type: mimeType ?? (type === 'video' ? 'video/mp4' : 'image/jpeg'),
    size: fileSize ?? 1,
    width: type === 'video' ? null : width,
    height: type === 'video' ? null : height,
  }))

/** Các file đã chọn mà chưa gửi, và ba cách để chọn thêm. */
export function useDraftFiles(place: Place) {
  const { t } = useLocale()
  const engine = useEngine()
  const key = placeKey(place)
  const files = useChat((state) => state.draftFiles[key]) ?? NONE
  const current = () => engine.store.getState().draftFiles[key] ?? NONE

  const add = (picked: Picked[]) => {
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
    photos: async () =>
      add(
        fromPicker(
          await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images', 'videos'],
            allowsMultipleSelection: true,
            orderedSelection: true,
            selectionLimit: MAX_FILES_PER_MESSAGE,
            quality: 0.85,
          }),
        ),
      ),
    camera: async () => {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync()
      if (!granted) return toast(t('files.allowCamera'))
      add(fromPicker(await ImagePicker.launchCameraAsync({ quality: 0.85 })))
    },
    documents: async () => {
      const { assets } = await DocumentPicker.getDocumentAsync({ multiple: true })
      add(
        (assets ?? []).map(({ uri, name, mimeType, size }) => ({
          uri,
          name,
          type: mimeType ?? 'application/octet-stream',
          size: size ?? 1,
        })),
      )
    },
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
