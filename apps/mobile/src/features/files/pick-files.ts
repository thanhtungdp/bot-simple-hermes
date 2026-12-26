import { MAX_FILES_PER_MESSAGE } from '@simple/contracts/limits'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { useLocale } from '../../state/locale'
import { toast } from '../../ui/toast'

export interface PickedFile {
  uri: string
  name: string
  type: string
  size: number
  width?: number | null
  height?: number | null
}

const nameOf = (uri: string) => decodeURIComponent(uri.slice(uri.lastIndexOf('/') + 1))
const QUALITY = 0.85

const fromPicker = ({ assets }: ImagePicker.ImagePickerResult): PickedFile[] =>
  (assets ?? []).map(({ uri, fileName, mimeType, fileSize, width, height, type }) => ({
    uri,
    name: fileName ?? nameOf(uri),
    type: mimeType ?? (type === 'video' ? 'video/mp4' : 'image/jpeg'),
    size: fileSize ?? 1,
    width: type === 'video' ? null : width,
    height: type === 'video' ? null : height,
  }))

const library = (mediaTypes: ImagePicker.MediaType[], many: boolean) =>
  ImagePicker.launchImageLibraryAsync({
    mediaTypes,
    quality: QUALITY,
    ...(many && {
      allowsMultipleSelection: true,
      orderedSelection: true,
      selectionLimit: MAX_FILES_PER_MESSAGE,
    }),
  }).then(fromPicker)

/** Các cách lấy file từ điện thoại, dùng chung cho tin nhắn và cho ô của bảng dữ liệu. */
export function usePickers() {
  const { t } = useLocale()
  return {
    photos: () => library(['images', 'videos'], true),
    pictures: (many: boolean) => library(['images'], many),
    camera: async (): Promise<PickedFile[]> => {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync()
      if (granted) return fromPicker(await ImagePicker.launchCameraAsync({ quality: QUALITY }))
      toast(t('files.allowCamera'))
      return []
    },
    documents: async (): Promise<PickedFile[]> => {
      const { assets } = await DocumentPicker.getDocumentAsync({ multiple: true })
      return (assets ?? []).map(({ uri, name, mimeType, size }) => ({
        uri,
        name,
        type: mimeType ?? 'application/octet-stream',
        size: size ?? 1,
      }))
    },
  }
}
