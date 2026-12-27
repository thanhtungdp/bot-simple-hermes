import { createHash } from 'node:crypto'
import { sessions } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { permissionsOf } from '../../platform/permissions'
import type { Services } from '../../platform/services'
import { STRUCTURE } from '../../platform/structure'
import { findActiveUser } from '../users'
import type { Auth } from './better-auth'
import { markSeen } from './sign-ins'

const MAX_KNOWN = 1_000
interface Known {
  version: string
  principal: Principal
}
const known = new Map<string, Known>()

/** Phiên còn đó không, và mã cấu trúc hiện giờ. Quyền, vai trò hay tên đổi thì mã này đổi. */
async function stateOf({ db }: Services, sessionId: string | null) {
  const { rows } = await db.execute<{ version: string; alive: boolean }>(sql`
    select ${STRUCTURE} as version, exists (
      select from ${sessions} where id = ${sessionId}::uuid and expires_at > now()) as alive`)
  return rows[0]
}

/**
 * Cookie đã kiểm tra rồi thì chỉ hỏi một câu là phiên còn sống và quyền chưa đổi. Nhờ vậy đăng xuất,
 * khóa tài khoản hay đổi quyền vẫn có hiệu lực ngay ở yêu cầu sau.
 */
export async function authenticateSession(
  services: Services,
  auth: Auth,
  headers: Headers,
): Promise<Principal | null> {
  const key = createHash('sha256')
    .update(`${services.config.DATABASE_URL}\n${headers.get('cookie')}`)
    .digest('base64')
  const before = known.get(key)
  const state = await stateOf(services, before?.principal.sessionId ?? null)
  if (before && state?.alive && state.version === before.version) {
    await markSeen(services, before.principal.id)
    return before.principal
  }
  known.delete(key)
  const principal = await readSession(services, auth, headers)
  if (principal && state) {
    if (known.size >= MAX_KNOWN) known.clear()
    known.set(key, { version: state.version, principal })
  }
  return principal
}

async function readSession(
  services: Services,
  auth: Auth,
  headers: Headers,
): Promise<Principal | null> {
  const session = await auth.api.getSession({ headers, query: { disableRefresh: true } })
  if (!session) return null
  const user = await findActiveUser(services.db, session.user.id)
  if (!user) return null
  await markSeen(services, user.id)
  return {
    kind: 'user',
    id: user.id,
    userId: user.id,
    name: user.name,
    sessionId: session.session.id,
    permissions: await permissionsOf(services.db, user),
  }
}
