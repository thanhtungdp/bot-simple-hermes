import { kindOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { Image } from 'expo-image'
import { makeStyles } from '../../state/theme'
import { FileIcon } from '../../ui/file-icon'
import { remoteSource } from '../files/message-files'

const useStyles = makeStyles((look) => ({ picture: { backgroundColor: look.secondary } }))

export const isPicture = (file: FileInfo) => file.hasPreview || kindOf(file) === 'image'

/** Ảnh thu nhỏ, hoặc hình trang giấy với các loại file khác. */
export function FileThumb({ file, size }: { file: FileInfo; size: number }) {
  const styles = useStyles()
  if (!isPicture(file)) return <FileIcon name={file.name} mime={file.mime} size={size} />
  return (
    <Image
      source={remoteSource(file.id, file.hasPreview ? '?preview=true' : '')}
      recyclingKey={file.id}
      cachePolicy="memory-disk"
      contentFit="cover"
      transition={120}
      style={[styles.picture, { width: size, height: size, borderRadius: Math.min(12, size / 4) }]}
    />
  )
}
