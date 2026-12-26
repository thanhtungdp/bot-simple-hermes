import type { SharedFile, SharedFilter, SharedLink } from '@simple/contracts'
import { FILE_GROUPS } from '@simple/contracts/file-groups'
import { files, members, messages, type Tx } from '@simple/db'
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  not,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import { toFileInfo } from '../files'
import { fileOrSender, textOrSender } from './search.repo'

interface Page extends SharedFilter {
  userId: string
  /** Trống là mọi cuộc trò chuyện người này đang tham gia. */
  conversationId?: string | undefined
  before?: string | undefined
  limit: number
}

const wordsOf = (search: string | undefined) => search?.split(/\s+/).filter(Boolean) ?? []

/** Tin còn đọc được, do đúng người gửi và trong khoảng thời gian đang lọc. */
const matching = ({ senderId, since }: SharedFilter) =>
  and(
    or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date())),
    senderId ? eq(messages.senderId, senderId) : undefined,
    since ? gte(messages.createdAt, new Date(since)) : undefined,
  )

const placeOf = (message: typeof messages.$inferSelect) => ({
  conversationId: message.conversationId,
  messageId: message.id,
  seq: message.seq,
  threadId: message.threadId,
  topicId: message.topicId,
  senderName: message.senderName,
  createdAt: message.createdAt.toISOString(),
})

const roomsOf = (tx: Tx, { userId, conversationId }: Page) =>
  tx
    .select({ id: members.conversationId })
    .from(members)
    .where(
      and(
        eq(members.userId, userId),
        conversationId ? eq(members.conversationId, conversationId) : eq(members.hidden, false),
      ),
    )
    .as('rooms')

type Rooms = ReturnType<typeof roomsOf>

/**
 * Lấy vài mục mới nhất của từng nơi bằng chỉ mục rồi mới trộn lại. Nhờ vậy người ở trong hàng trăm
 * nhóm với hàng trăm nghìn file vẫn chỉ đọc đúng phần đầu của mỗi nhóm.
 */
async function newestIn(tx: Tx, rooms: Rooms, latest: SQL, limit: number): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(
    sql`select latest.id from ${rooms} cross join lateral (${latest}) latest order by latest.id desc limit ${limit}`,
  )
  return rows.map(({ id }) => id)
}

/** Mọi file đã gửi, mới nhất trước. Tin thoại chỉ có mặt khi lọc riêng âm thanh. */
export async function findSharedFiles(
  tx: Tx,
  input: Page & { kind: 'image' | 'file' },
): Promise<SharedFile[]> {
  const { kind, before, limit, type } = input
  const isImage = or(like(files.mime, 'image/%'), like(files.mime, 'video/%')) ?? sql`false`
  const extensions = type && FILE_GROUPS[type].join('|')
  const rooms = roomsOf(tx, input)
  const latest = tx
    .select({ id: files.id })
    .from(files)
    .innerJoin(messages, eq(messages.id, files.messageId))
    .where(
      and(
        eq(files.conversationId, rooms.id),
        isNotNull(files.messageId),
        kind === 'image' ? isImage : not(isImage),
        type === 'audio' ? undefined : isNull(files.duration),
        before ? lt(files.id, before) : undefined,
        extensions ? sql`${files.name} ~* ${`\\.(${extensions})$`}` : undefined,
        fileOrSender(wordsOf(input.search)),
        matching(input),
      ),
    )
    .orderBy(desc(files.id))
    .limit(limit)
  const ids = await newestIn(tx, rooms, latest.getSQL(), limit)
  if (ids.length === 0) return []
  const rows = await tx
    .select({ file: files, message: messages })
    .from(files)
    .innerJoin(messages, eq(messages.id, files.messageId))
    .where(inArray(files.id, ids))
    .orderBy(desc(files.id))
  return rows.map(({ file, message }) => ({ file: toFileInfo(file), ...placeOf(message) }))
}

/** Dừng trước dấu câu và dấu đóng ngoặc ở cuối, vì chúng thuộc về câu văn. */
const LINK = /https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}*_]/g
/** Phải viết đúng như trong `messages_links_idx` thì PostgreSQL mới dùng chỉ mục đó. */
const HAS_LINK = sql`${messages.text} ~ 'https?://'`

export async function findLinks(tx: Tx, input: Page): Promise<SharedLink[]> {
  const { before, limit } = input
  const rooms = roomsOf(tx, input)
  const latest = tx
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, rooms.id),
        HAS_LINK,
        before ? lt(messages.id, before) : undefined,
        textOrSender(wordsOf(input.search)),
        matching(input),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(limit)
  const ids = await newestIn(tx, rooms, latest.getSQL(), limit)
  if (ids.length === 0) return []
  const rows = await tx
    .select()
    .from(messages)
    .where(inArray(messages.id, ids))
    .orderBy(desc(messages.id))
  return rows.flatMap((row) =>
    [...new Set(row.text.match(LINK) ?? [])].map((url) => ({ url, ...placeOf(row) })),
  )
}
