import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { Directory, File, Paths } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'
import { authHeaders, serverOrigin } from '../../lib/server'

/** Tải về bộ nhớ tạm của app, lần sau mở lại thì có sẵn. */
export async function localCopy({ id, name }: FileInfo): Promise<string> {
  const folder = new Directory(Paths.cache, 'files', id)
  if (!folder.exists) folder.create({ intermediates: true })
  const target = new File(folder, name.replace(/[/\\:]/g, '-'))
  if (target.exists) return target.uri
  // Tải dở mà mất mạng thì không được để lại nửa file ở đúng tên thật.
  const partial = new File(folder, 'partial')
  if (partial.exists) partial.delete()
  await File.downloadFileAsync(serverOrigin() + contentUrl(id), partial, {
    headers: authHeaders(),
  })
  await partial.move(target)
  return target.uri
}

/** Tải về máy rồi đưa cho app khác mở, vì máy chủ chỉ cho người đã đăng nhập tải. */
export async function shareFile(file: FileInfo) {
  await shareAsync(await localCopy(file), { mimeType: file.mime, dialogTitle: file.name })
}
