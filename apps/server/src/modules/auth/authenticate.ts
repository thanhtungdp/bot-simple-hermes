import type { Principal } from '../../kernel/principal'
import { permissionsOf } from '../../platform/permissions'
import type { Services } from '../../platform/services'
import { findActiveUser } from '../users'
import type { Auth } from './better-auth'
import { markSeen } from './sign-ins'

/** Đọc lại người dùng mỗi lần gọi, nên khóa tài khoản hay đổi quyền có hiệu lực ngay. */
export async function authenticateSession(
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
