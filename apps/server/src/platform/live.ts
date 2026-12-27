import type { Run, TypingNotice } from '@simple/contracts'
import type { Db, Tx } from '@simple/db'
import { sql } from 'drizzle-orm'

export const LIVE_CHANNEL = 'simple_live'

/** Tin tạm giữa Worker và API, mất cũng không sao vì dữ liệu gốc nằm trong bảng. */
export type LiveNotice =
  | TypingNotice
  | { type: 'run'; conversationId: string; runId: Run['id'] }
  | { type: 'reactions'; conversationId: string; messageId: string }
  | { type: 'review'; conversationId: string; messageId: string }
  | { type: 'board'; conversationId: string }
  | { type: 'text'; conversationId: string; runId: string; offset: number; delta: string }
  /** Có yêu cầu dừng hoặc câu trả lời mới cho lượt chạy này. */
  | { type: 'control'; runId: string }
  /** Có lệnh mới chờ quản trị duyệt, hoặc vừa có người quyết định. */
  | { type: 'approvals' }
  /** Danh sách cuộc trò chuyện của những người này vừa đổi. */
  | { type: 'conversations'; userIds: string[] }
  | { type: 'records'; baseId: string; tableId: string; ids: string[] | null }
  | { type: 'tables' }
  | { type: 'chart'; version: number; published: boolean }
  /** Quyền hoặc trạng thái tài khoản vừa đổi, các màn hình đang mở phải kiểm tra lại. */
  | { type: 'access'; userId: string }

/** NOTIFY giới hạn 8000 byte. Một ký tự JSON dài tối đa 6 byte nên 1000 ký tự luôn vừa. */
export const MAX_DELTA = 1000

/** Giữ mỗi lời báo dưới giới hạn 8000 byte của NOTIFY. */
const USERS_PER_NOTICE = 100

export const notifyLive = (db: Db | Tx, notice: LiveNotice) =>
  db.execute(sql`select pg_notify(${LIVE_CHANNEL}, ${JSON.stringify(notice)})`)

export async function notifyConversations(db: Db | Tx, userIds: string[]) {
  for (let i = 0; i < userIds.length; i += USERS_PER_NOTICE) {
    await notifyLive(db, {
      type: 'conversations',
      userIds: userIds.slice(i, i + USERS_PER_NOTICE),
    })
  }
}
