import { type Db, permissionGroups, users } from '@simple/db'
import { eq, sql } from 'drizzle-orm'

/** Đưa về lúc chưa có tài khoản nào. Nhóm quyền trỏ tới người nên bị xóa theo, phải đặt lại nhóm mặc định. */
export async function clearUsers(db: Db) {
  const kept = await db.select().from(permissionGroups).where(eq(permissionGroups.isDefault, true))
  await db.execute(sql`truncate ${users} cascade`)
  await db.insert(permissionGroups).values(kept)
}
