import { agents, agentUsers, type Db, type Tx, users } from '@simple/db'
import { and, asc, eq, exists, inArray, isNull, or } from 'drizzle-orm'
import { groupsOf, permissionsOf } from './permissions'

/** Các bot đang bật mà người này được giao việc. Đọc lại mỗi lần nên thu quyền là có hiệu lực ngay. */
export async function usableAgents(db: Db | Tx, userId: string) {
  const [user] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  if (!user) return []
  const permissions = await permissionsOf(db, user)
  if (!permissions.has('agents.use')) return []
  const shared = (await groupsOf(db, userId)).flatMap(({ agentIds }) => agentIds)
  const allowed = permissions.has('agents.manage')
    ? undefined
    : or(
        inArray(agents.id, shared),
        eq(agents.access, 'everyone'),
        exists(
          db
            .select({ id: agentUsers.userId })
            .from(agentUsers)
            .where(and(eq(agentUsers.agentId, agents.id), eq(agentUsers.userId, userId))),
        ),
      )
  return db
    .select()
    .from(agents)
    .where(and(eq(agents.enabled, true), allowed))
    .orderBy(asc(agents.id))
}
