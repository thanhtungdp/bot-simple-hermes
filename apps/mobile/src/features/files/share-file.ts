import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { Directory, File, Paths } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'
import { authHeaders, serverOrigin } from '../../lib/server'

/** Tải về máy rồi đưa cho app khác mở, vì máy chủ chỉ cho người đã đăng nhập tải. */
export async function shareFile({ id, name, mime }: FileInfo) {
  const folder = new Directory(Paths.cache, 'files', id)
  if (!folder.exists) folder.create({ intermediates: true })
  const target = new File(folder, name.replace(/[/\\:]/g, '-'))
  if (!target.exists) {
    await File.downloadFileAsync(serverOrigin() + contentUrl(id), target, {
      headers: authHeaders(),
    })
  }
  await shareAsync(target.uri, { mimeType: mime, dialogTitle: name })
}
