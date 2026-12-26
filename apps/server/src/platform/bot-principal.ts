import type { Permission } from '@simple/contracts'
import { type Db, users } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import type { Principal } from '../kernel/principal'
import { permissionsOf } from './permissions'

/** Phần tối đa một bot làm được với dữ liệu, dù người hỏi có quyền rộng hơn. */
export const BOT_PERMISSIONS: ReadonlySet<Permission> = new Set([
  'data.read',
  'data.write',
  // Không có công cụ xuất file nào qua MCP, quyền này chỉ cho biết bot có bị giới hạn số dòng không.
  'data.export',
])

/**
 * Bot làm việc thay cho người đã hỏi nó: chỉ có những quyền mà cả hai cùng có, và chỉ thấy những
 * dòng người đó được xem. Đọc lại mỗi lần gọi, nên thu quyền của người hỏi là bot cũng mất theo.
 */
export async function botFor(
  db: Db,
  bot: { id: string; name: string },
  askerId: string | null,
): Promise<Principal | undefined> {
  if (!askerId) return undefined
  const [asker] = await db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(and(eq(users.id, askerId), isNull(users.disabledAt)))
  if (!asker) return undefined
  const theirs = await permissionsOf(db, asker)
  return {
    kind: 'bot',
    id: bot.id,
    userId: asker.id,
    name: bot.name,
    askedBy: asker.name,
    permissions: new Set([...BOT_PERMISSIONS].filter((name) => theirs.has(name))),
  }
}
