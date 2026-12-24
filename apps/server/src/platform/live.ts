import type { Run } from '@simple/contracts'
import type { Db, Tx } from '@simple/db'
import { sql } from 'drizzle-orm'

export const LIVE_CHANNEL = 'simple_live'

/** Tin tạm giữa Worker và API, mất cũng không sao vì dữ liệu gốc nằm trong bảng. */
export type LiveNotice =
  | { type: 'run'; conversationId: string; runId: Run['id'] }
  | { type: 'text'; conversationId: string; runId: string; offset: number; delta: string }
  /** Có yêu cầu dừng hoặc câu trả lời mới cho lượt chạy này. */
  | { type: 'control'; runId: string }
  /** Quyền hoặc trạng thái tài khoản vừa đổi, các màn hình đang mở phải kiểm tra lại. */
  | { type: 'access'; userId: string }

/** NOTIFY giới hạn 8000 byte. Một ký tự JSON dài tối đa 6 byte nên 1000 ký tự luôn vừa. */
export const MAX_DELTA = 1000

export const notifyLive = (db: Db | Tx, notice: LiveNotice) =>
  db.execute(sql`select pg_notify(${LIVE_CHANNEL}, ${JSON.stringify(notice)})`)
