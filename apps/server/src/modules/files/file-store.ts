import type { Readable } from 'node:stream'
import { buffer } from 'node:stream/consumers'
import type { FileInfo } from '@simple/contracts'
import { files } from '@simple/db'
import { eq, inArray } from 'drizzle-orm'
import sharp from 'sharp'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { contentOf, findUnsentFiles, lockSharing, toFileInfo } from './files.repo'

const PREVIEW_PX = 960
const MAX_IMAGE_BYTES = 40 * 1024 * 1024
const RASTER = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'])
const UNSENT_MS = 86_400_000

const fileKey = (id: string) => `files/${id}`
const previewKey = (id: string) => `previews/${id}`

/** Đọc nội dung hoặc ảnh thu nhỏ của một file. File chuyển tiếp thì nằm dưới mã của file gốc. */
export async function readFile(
  { db, storage }: Pick<Services, 'db' | 'storage'>,
  id: string,
  { preview = false, range }: { preview?: boolean; range?: string | undefined } = {},
) {
  const content = await contentOf(db, id)
  return storage.get(preview ? previewKey(content) : fileKey(content), range)
}

/**
 * Xóa một file. Nội dung chỉ mất khi không còn bản chuyển tiếp nào dùng chung. Mọi dòng dùng chung
 * được khóa trước, nên hai lần xóa hay một lần chuyển tiếp cùng lúc không làm sót hoặc mất nội dung.
 */
const removeFile = ({ db, storage }: Services, id: string) =>
  db.transaction(async (tx) => {
    const content = await contentOf(tx, id)
    const sharing = await lockSharing(tx, content)
    if (sharing.every((other) => other === id)) {
      await storage.delete(fileKey(content))
      await storage.delete(previewKey(content))
    }
    await tx.delete(files).where(eq(files.id, id))
  })

async function makePreview({ storage }: Services, id: string) {
  const original = await storage.get(fileKey(id))
  if (!original) return undefined
  const image = sharp(await buffer(original.body)).rotate()
  const { data, info } = await image
    .resize({ width: PREVIEW_PX, height: PREVIEW_PX, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer({ resolveWithObject: true })
  await storage.put(previewKey(id), data, data.length, 'image/webp')
  return { width: info.width, height: info.height, hasPreview: true }
}

/** Cất nội dung cho một dòng `files` đã có, rồi đánh dấu là dùng được. */
export async function storeFile(
  services: Services,
  file: Pick<FileInfo, 'id' | 'mime' | 'size'>,
  body: Readable | Buffer,
  log: Logger,
): Promise<FileInfo> {
  await services.storage.put(fileKey(file.id), body, file.size, file.mime)
  const preview =
    RASTER.has(file.mime) && file.size <= MAX_IMAGE_BYTES
      ? await makePreview(services, file.id).catch((error) => {
          log.warn({ err: error, fileId: file.id }, 'Không tạo được ảnh thu nhỏ')
          return undefined
        })
      : undefined
  const [row] = await services.db
    .update(files)
    .set({ ...preview, readyAt: new Date() })
    .where(eq(files.id, file.id))
    .returning()
  if (!row) throw new Error('File không còn trong cơ sở dữ liệu')
  return toFileInfo(row)
}

export async function removeUnsentFiles(services: Services) {
  const before = new Date(Date.now() - UNSENT_MS)
  for (const id of await findUnsentFiles(services.db, before)) await removeFile(services, id)
}

/** Xóa hẳn file của những tin đã hết hạn. */
export async function removeFilesOf(services: Services, messageIds: string[]) {
  const rows = await services.db
    .select({ id: files.id })
    .from(files)
    .where(inArray(files.messageId, messageIds))
  for (const { id } of rows) await removeFile(services, id)
}

export interface IncomingFile {
  name: string
  mime: string
  /** Trống khi nguồn không báo trước. */
  size: number | undefined
  body: Readable
}

/** Lưu file bot tạo ra. Trả về mã để gắn vào câu trả lời của bot. */
export async function saveAgentFile(
  services: Services,
  conversationId: string,
  incoming: IncomingFile,
  log: Logger,
): Promise<string> {
  const limit = services.config.MAX_FILE_MB * 1024 * 1024
  const tooLarge = () => new Error(`lớn hơn ${services.config.MAX_FILE_MB} MB`)
  let { size } = incoming
  let body: Readable | Buffer = incoming.body
  if (size === undefined) {
    const chunks: Buffer[] = []
    size = 0
    for await (const chunk of incoming.body) {
      size += chunk.length
      if (size > limit) throw tooLarge()
      chunks.push(chunk)
    }
    body = Buffer.concat(chunks)
  }
  if (size > limit) {
    incoming.body.destroy()
    throw tooLarge()
  }
  const { name, mime } = incoming
  const [row] = await services.db
    .insert(files)
    .values({ conversationId, name: name.slice(0, 200), mime, size })
    .returning({ id: files.id })
  if (!row) throw new Error('Không tạo được file')
  await storeFile(services, { id: row.id, mime, size }, body, log)
  return row.id
}
