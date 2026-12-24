import type { SharedFile, SharedLink } from '@simple/contracts'
import { files, messages, type Tx } from '@simple/db'
import { and, desc, eq, gt, isNotNull, isNull, like, lt, not, or } from 'drizzle-orm'
import { toFileInfo } from '../files'

interface Page {
  conversationId: string
  before?: string
  limit: number
}

const alive = () => or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date()))

/** Mọi file đã gửi trong cuộc trò chuyện, mới nhất trước. */
export async function findSharedFiles(
  tx: Tx,
  { conversationId, kind, before, limit }: Page & { kind: 'image' | 'file' },
): Promise<SharedFile[]> {
  const isImage = like(files.mime, 'image/%')
  const rows = await tx
    .select({ file: files, message: messages })
    .from(files)
    .innerJoin(messages, eq(messages.id, files.messageId))
    .where(
      and(
        eq(files.conversationId, conversationId),
        isNotNull(files.messageId),
        kind === 'image' ? isImage : not(isImage),
        before ? lt(files.id, before) : undefined,
        alive(),
      ),
    )
    .orderBy(desc(files.id))
    .limit(limit)
  return rows.map(({ file, message }) => ({
    file: toFileInfo(file),
    messageId: message.id,
    seq: message.seq,
    senderName: message.senderName,
    createdAt: message.createdAt.toISOString(),
  }))
}

/** Dừng trước dấu câu và dấu đóng ngoặc ở cuối, vì chúng thuộc về câu văn. */
const LINK = /https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}*_]/g

export async function findLinks(
  tx: Tx,
  { conversationId, before, limit }: Page,
): Promise<SharedLink[]> {
  const rows = await tx
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        or(like(messages.text, '%https://%'), like(messages.text, '%http://%')),
        before ? lt(messages.id, before) : undefined,
        alive(),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(limit)
  return rows.flatMap((row) =>
    [...new Set(row.text.match(LINK) ?? [])].map((url) => ({
      url,
      messageId: row.id,
      seq: row.seq,
      senderName: row.senderName,
      createdAt: row.createdAt.toISOString(),
    })),
  )
}
