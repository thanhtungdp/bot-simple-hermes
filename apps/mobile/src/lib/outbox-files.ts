import type { FileSource } from '@simple/chat-core'
import { Directory, File, Paths } from 'expo-file-system'

const folder = new Directory(Paths.document, 'outbox')

/** Ảnh vừa chọn nằm ở thư mục tạm mà hệ thống có thể dọn, nên chép ra chỗ riêng tới khi gửi xong. */
export async function keepFile(key: string, file: FileSource): Promise<FileSource> {
  if (!('uri' in file)) return file
  if (!folder.exists) folder.create({ intermediates: true })
  const target = new File(folder, key)
  if (!target.exists) await new File(file.uri).copy(target)
  return { ...file, uri: target.uri }
}

export function dropFile(key: string) {
  const file = new File(folder, key)
  if (file.exists) file.delete()
}
