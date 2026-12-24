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
}

const DEFAULTS: Settings = {
  organization: { name: '', logo: null },
  mail: null,
}

export async function readSetting<K extends keyof Settings>(
  db: Db | Tx,
  key: K,
): Promise<Settings[K]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key))
  return row ? (row.value as Settings[K]) : DEFAULTS[key]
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
