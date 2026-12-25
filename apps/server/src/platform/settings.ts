import type { SystemSettings } from '@simple/contracts'
import { type Db, settings, type Tx } from '@simple/db'
import { eq } from 'drizzle-orm'

/** Các mục cài đặt chung và kiểu dữ liệu của từng mục. Thiếu mục nào thì dùng giá trị ở đây. */
interface Settings {
  organization: { name: string; logo: string | null }
  mail: {
    host: string
    port: number
    username: string
    /** Đã mã hóa bằng APP_SECRET. Trống khi máy chủ thư không cần đăng nhập. */
    password: string | null
    from: string
  } | null
  system: SystemSettings
  /** Đổi mỗi lần khôi phục, để app biết bản sao tin nhắn trên máy không còn đúng. */
  history: string | null
  /** Bản mới nhất mà lần kiểm tra gần đây thấy. */
  latestVersion: { version: string; checkedAt: string } | null
}

const DEFAULTS: Settings = {
  organization: { name: '', logo: null },
  mail: null,
  system: {
    nightlyBackup: true,
    timeZone: 'Asia/Ho_Chi_Minh',
    checkUpdates: true,
    pushText: false,
  },
  history: null,
  latestVersion: null,
}

export async function readSetting<K extends keyof Settings>(
  db: Db | Tx,
  key: K,
): Promise<Settings[K]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key))
  if (!row) return DEFAULTS[key]
  // Bản cũ chưa có mục mới thêm thì lấy giá trị mặc định của mục đó.
  const known = DEFAULTS[key]
  const value =
    known && typeof known === 'object' ? { ...known, ...(row.value as object) } : row.value
  return value as Settings[K]
}

export async function writeSetting<K extends keyof Settings>(
  tx: Tx,
  key: K,
  value: NonNullable<Settings[K]>,
) {
  const row = { value, updatedAt: new Date() }
  await tx
    .insert(settings)
    .values({ key, ...row })
    .onConflictDoUpdate({ target: settings.key, set: row })
}

export const clearSetting = (tx: Tx, key: keyof Settings) =>
  tx.delete(settings).where(eq(settings.key, key))
