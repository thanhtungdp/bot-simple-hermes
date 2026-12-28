import type { FileInfo } from '@simple/contracts'
import { type Db, dataLinks, dataTables, files, members, messages, type Tx } from '@simple/db'
import {
  and,
  asc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  lt,
  notExists,
  notInArray,
  or,
  sql,
} from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { stillInside } from '../../platform/base-readers'
import { seesRow } from '../../platform/row-scope'
import { reachableBases } from '../tables'

type FileRow = typeof files.$inferSelect

export const toFileInfo = (row: FileRow): FileInfo => ({
  id: row.id,
  name: row.name,
  mime: row.mime,
  size: row.size,
  width: row.width,
  height: row.height,
  duration: row.duration,
  hasPreview: row.hasPreview,
})

/**
 * File trong mục Dữ liệu: ai xem được bộ chứa bảng thì xem được file. Người chỉ thấy một phần thì chỉ
 * xem được file nằm trong dòng và cột họ thấy, và file chính họ vừa tải lên.
 */
async function readableInTables({ tx, principal }: OperationContext) {
  if (!principal.permissions.has('data.read')) return undefined
  const bases = await reachableBases(tx, principal)
  if (bases.length === 0) return undefined
  const partial = bases.flatMap(({ id, partial: some, narrowed }) => (some || narrowed ? [id] : []))
  const veil = bases[0]?.veil
  const shut = <K>(levels: ReadonlyMap<K, string> = new Map()) =>
    [...levels].flatMap(([id, level]) => (level === 'none' ? [id] : []))
  const shutTables = shut(veil?.tables)
  const shutFields = shut(veil?.fields)
  const { userId } = principal
  const inBases = exists(
    tx
      .select({ id: dataTables.id })
      .from(dataTables)
      .where(
        and(
          eq(dataTables.id, files.tableId),
          isNull(dataTables.deletedAt),
          inArray(
            dataTables.baseId,
            bases.map(({ id }) => id),
          ),
          shutTables.length > 0 ? notInArray(dataTables.id, shutTables) : undefined,
          partial.length > 0 && userId
            ? or(
                notInArray(dataTables.baseId, partial),
                eq(files.uploadedBy, userId),
                exists(
                  tx
                    .select({ id: dataLinks.toId })
                    .from(dataLinks)
                    .where(
                      and(
                        eq(dataLinks.toId, files.id),
                        shutFields.length > 0
                          ? notInArray(dataLinks.fieldId, shutFields)
                          : undefined,
                        seesRow(userId, dataTables.id, dataLinks.fromId),
                      ),
                    ),
                ),
              )
            : undefined,
        ),
      ),
  )
  return inBases
}

/** Người trong cuộc trò chuyện, và người duyệt đối với file đang chờ duyệt. */
function readableBy({ tx, principal }: OperationContext) {
  const { userId } = principal
  if (!userId) return undefined
  const inside = exists(
    tx
      .select({ id: members.userId })
      .from(members)
      .where(
        and(
          eq(members.conversationId, files.conversationId),
          eq(members.userId, userId),
          stillInside(tx),
        ),
      ),
  )
  if (!principal.permissions.has('approvals.decide')) return inside
  const waiting = exists(
    tx
      .select({ id: messages.id })
      .from(messages)
      .where(and(eq(messages.id, files.messageId), eq(messages.reviewStatus, 'waiting'))),
  )
  return or(inside, waiting)
}

/** File mà người gọi xem được, trong cuộc trò chuyện hoặc trong mục Dữ liệu. */
export async function findReadableFile(ctx: OperationContext, id: string): Promise<FileRow> {
  const readable = or(readableBy(ctx), await readableInTables(ctx))
  if (!readable) throw notFound('file')
  const [row] = await ctx.tx
    .select()
    .from(files)
    .where(and(eq(files.id, id), readable, isNotNull(files.readyAt)))
  if (!row) throw notFound('file')
  return row
}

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

/** Mã mà nội dung của file được cất dưới tên đó. */
export async function contentOf(tx: Db | Tx, id: string): Promise<string> {
  const [row] = await tx.select({ contentId: files.contentId }).from(files).where(eq(files.id, id))
  return row?.contentId ?? id
}

/** Khóa và trả về mã của mọi file dùng chung một nội dung. */
export async function lockSharing(tx: Tx, contentId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: files.id })
    .from(files)
    .where(or(eq(files.id, contentId), eq(files.contentId, contentId)))
    .orderBy(asc(files.id))
    .for('update')
  return rows.map(({ id }) => id)
}

/** Nhân các file sang một cuộc trò chuyện khác, chưa thuộc tin nào. Nội dung dùng chung, không chép. */
export async function shareFiles(
  tx: Tx,
  { fileIds, conversationId, uploadedBy }: Omit<Attachment, 'messageId'>,
): Promise<string[]> {
  if (fileIds.length === 0) return []
  const rows = await tx
    .select()
    .from(files)
    .where(and(inArray(files.id, fileIds), isNotNull(files.readyAt)))
    .orderBy(asc(files.id))
    .for('share')
  if (rows.length !== fileIds.length) throw notFound('file')
  const copies = await tx
    .insert(files)
    .values(
      rows.map(({ id, contentId, name, mime, size, width, height, duration, hasPreview }) => ({
        conversationId,
        uploadedBy,
        name,
        mime,
        size,
        width,
        height,
        duration,
        hasPreview,
        contentId: contentId ?? id,
        readyAt: new Date(),
      })),
    )
    .returning({ id: files.id })
  return copies.map(({ id }) => id)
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

/** Những file đã tải lên đúng bảng này, theo mã. */
export async function filesOfTable(
  tx: Tx,
  tableId: string,
  ids: readonly string[],
): Promise<Map<string, FileInfo>> {
  if (ids.length === 0) return new Map()
  const rows = await tx
    .select()
    .from(files)
    .where(and(inArray(files.id, [...ids]), eq(files.tableId, tableId), isNotNull(files.readyAt)))
  return new Map(rows.map((row) => [row.id, toFileInfo(row)]))
}

export const releaseFiles = (tx: Tx, ids: readonly string[]) =>
  tx
    .update(files)
    .set({ releasedAt: new Date() })
    .where(inArray(files.id, [...ids]))

/** Đã tải lên mà không tin nào hay ô nào giữ. */
export async function findUnsentFiles(db: Db, before: Date): Promise<string[]> {
  const rows = await db
    .select({ id: files.id })
    .from(files)
    .where(
      and(
        isNull(files.messageId),
        lt(files.createdAt, before),
        or(isNull(files.releasedAt), lt(files.releasedAt, before)),
        notExists(db.select({ one: sql`1` }).from(dataLinks).where(eq(dataLinks.toId, files.id))),
      ),
    )
    .limit(500)
  return rows.map((row) => row.id)
}
