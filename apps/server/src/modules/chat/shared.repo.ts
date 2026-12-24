import type { SharedFile, SharedFilter, SharedLink } from '@simple/contracts'
import { FILE_GROUPS } from '@simple/contracts/file-groups'
import { files, messages, type Tx } from '@simple/db'
import { and, desc, eq, gt, gte, isNotNull, isNull, like, lt, not, or, sql } from 'drizzle-orm'
import { toFileInfo } from '../files'
import { containsAll } from './search.repo'

interface Page extends SharedFilter {
  conversationId: string
  before?: string
  limit: number
}

const alive = () => or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date()))

const wordsOf = (search: string | undefined) => search?.split(/\s+/).filter(Boolean) ?? []

/** Tin còn đọc được, do đúng người gửi và trong khoảng thời gian đang lọc. */
const matching = ({ senderId, since }: SharedFilter) =>
  and(
    alive(),
    senderId ? eq(messages.senderId, senderId) : undefined,
    since ? gte(messages.createdAt, new Date(since)) : undefined,
  )

const placeOf = (message: typeof messages.$inferSelect) => ({
  messageId: message.id,
  seq: message.seq,
  threadId: message.threadId,
  topicId: message.topicId,
  senderName: message.senderName,
  createdAt: message.createdAt.toISOString(),
})

/** Mọi file đã gửi trong cuộc trò chuyện, mới nhất trước. */
export async function findSharedFiles(
  tx: Tx,
  input: Page & { kind: 'image' | 'file' },
): Promise<SharedFile[]> {
  const { conversationId, kind, before, limit, type } = input
  const isImage = or(like(files.mime, 'image/%'), like(files.mime, 'video/%')) ?? sql`false`
  const extensions = type && FILE_GROUPS[type].join('|')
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
        extensions ? sql`${files.name} ~* ${`\\.(${extensions})$`}` : undefined,
        containsAll(files.name, wordsOf(input.search)),
        matching(input),
      ),
    )
    .orderBy(desc(files.id))
    .limit(limit)
  return rows.map(({ file, message }) => ({ file: toFileInfo(file), ...placeOf(message) }))
}

/** Dừng trước dấu câu và dấu đóng ngoặc ở cuối, vì chúng thuộc về câu văn. */
const LINK = /https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}*_]/g

export async function findLinks(tx: Tx, input: Page): Promise<SharedLink[]> {
  const { conversationId, before, limit } = input
  const words = wordsOf(input.search)
  const rows = await tx
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        or(like(messages.text, '%https://%'), like(messages.text, '%http://%')),
        before ? lt(messages.id, before) : undefined,
        containsAll(messages.text, words),
        matching(input),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(limit)
  return rows.flatMap((row) =>
    [...new Set(row.text.match(LINK) ?? [])].map((url) => ({ url, ...placeOf(row) })),
  )
}
