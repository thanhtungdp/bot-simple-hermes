import type { FileInfo } from '@simple/contracts'
import { type Db, files, type Tx } from '@simple/db'
import { and, asc, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'

type FileRow = typeof files.$inferSelect

export const toFileInfo = (row: FileRow): FileInfo => ({
  id: row.id,
  name: row.name,
  mime: row.mime,
  size: row.size,
  width: row.width,
  height: row.height,
  hasPreview: row.hasPreview,
})

export async function filesOfMessages(
  tx: Db | Tx,
  messageIds: string[],
): Promise<Map<string, FileInfo[]>> {
  const found = new Map<string, FileInfo[]>()
  if (messageIds.length === 0) return found
  const rows = await tx
    .select()
    .from(files)
    .where(inArray(files.messageId, messageIds))
    .orderBy(asc(files.id))
  for (const row of rows) {
    if (!row.messageId) continue
    found.set(row.messageId, [...(found.get(row.messageId) ?? []), toFileInfo(row)])
  }
  return found
}

export interface Attachment {
  messageId: string
  conversationId: string
  /** Trống khi người gửi là bot. */
  uploadedBy: string | null
  fileIds: string[]
}

/** Chỉ gắn được file do chính người gửi tải lên đúng cuộc trò chuyện này và chưa gửi lần nào. */
export async function attachFiles(tx: Tx, input: Attachment): Promise<FileInfo[]> {
  if (input.fileIds.length === 0) return []
  const rows = await tx
    .update(files)
    .set({ messageId: input.messageId })
    .where(
      and(
        inArray(files.id, input.fileIds),
        eq(files.conversationId, input.conversationId),
        input.uploadedBy ? eq(files.uploadedBy, input.uploadedBy) : isNull(files.uploadedBy),
        isNull(files.messageId),
        isNotNull(files.readyAt),
      ),
    )
    .returning()
  if (rows.length !== new Set(input.fileIds).size) {
    throw new AppError('bad_request', 'File đính kèm không còn. Hãy chọn lại file rồi gửi')
  }
  return rows.sort((a, b) => (a.id < b.id ? -1 : 1)).map(toFileInfo)
}

export async function findUnsentFiles(db: Db, before: Date): Promise<string[]> {
  const rows = await db
    .select({ id: files.id })
    .from(files)
    .where(and(isNull(files.messageId), lt(files.createdAt, before)))
    .limit(500)
  return rows.map((row) => row.id)
}
