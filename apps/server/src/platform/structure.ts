import type { Db, Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'

/**
 * Cấu trúc bảng, quyền và danh sách người hiếm khi đổi nhưng lần đọc nào cũng cần. Chúng được nhớ trong
 * bộ nhớ, kèm mã của bảng `structure_version`. PostgreSQL đổi mã này trong cùng giao dịch với thay đổi,
 * và mỗi yêu cầu đều đọc lại nó, nên thu quyền hay sửa cột vẫn có hiệu lực ngay ở yêu cầu sau.
 */
const MAX_KEPT = 5_000

export const STRUCTURE: SQL = sql`(select version from public.structure_version)`

let current: string | undefined
let kept = new Map<string, unknown>()
const versions = new WeakMap<object, string>()

/** Chỉ dùng cho giao dịch đọc. Giao dịch ghi phải thấy chính những gì nó vừa sửa. */
export const readsAt = (tx: Tx, version: string) => versions.set(tx, version)

/** Nhớ kết quả của `load`. Bản được trả về dùng chung cho nhiều yêu cầu nên không được sửa. */
export async function remembered<T>(tx: Db | Tx, key: string, load: () => Promise<T>): Promise<T> {
  const version = versions.get(tx)
  if (!version) return load()
  if (version === current && kept.has(key)) return kept.get(key) as T
  const value = await load()
  if (version !== current) {
    current = version
    kept = new Map()
  }
  if (kept.size >= MAX_KEPT) kept.clear()
  kept.set(key, value)
  return value
}
