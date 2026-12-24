import { signIns, users } from '@simple/db'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { findUserByEmail } from '../users'

const SEEN_GAP_MS = 5 * 60_000
const MAX_AGENT = 300
type Outcome = (typeof signIns.$inferInsert)['outcome']
type Method = NonNullable<(typeof signIns.$inferInsert)['method']>

const Body = z.object({ email: z.string().trim().toLowerCase() })
const PATHS: Record<string, Method> = {
  '/sign-in/email': 'password',
  '/sign-in/email-otp': 'code',
}

/** Người này đang vào bằng cách nào. Phiên sinh ra khi đổi mật khẩu thì không tính. */
export function methodOf(
  context: { path?: string | undefined; params?: Record<string, unknown> | undefined } | null,
): Method | undefined {
  if (context?.path !== '/callback/:id') return PATHS[context?.path ?? '']
  const { id } = context.params ?? {}
  return id === 'google' || id === 'microsoft' ? id : undefined
}

/** Ghi lỗi thì chỉ báo log, người dùng vẫn vào được. */
async function record(
  { db }: Services,
  log: Pick<Logger, 'error'>,
  row: typeof signIns.$inferInsert,
) {
  try {
    await db.insert(signIns).values({ ...row, userAgent: row.userAgent?.slice(0, MAX_AGENT) })
  } catch (error) {
    log.error({ err: error }, 'Không ghi được lịch sử đăng nhập')
  }
}

/** Vào được, hoặc đúng mật khẩu mà tài khoản đang khóa. */
export async function recordSession(
  services: Services,
  log: Pick<Logger, 'error'>,
  session: { userId: string; ipAddress?: string | null; userAgent?: string | null },
  method: Method | undefined,
  outcome: Extract<Outcome, 'ok' | 'disabled'>,
) {
  if (!method) return
  const { userId, ipAddress, userAgent } = session
  await record(services, log, {
    userId,
    outcome,
    method,
    ipAddress: ipAddress || null,
    userAgent: userAgent || null,
  })
}

/** Gõ sai mật khẩu hoặc sai mã. */
export async function recordFailure(
  services: Services,
  request: FastifyRequest,
  method: 'password' | 'code',
) {
  const email = Body.safeParse(request.body).data?.email
  const user = email && (await findUserByEmail(services.db, email))
  if (!user) return
  await record(services, request.log as Pick<Logger, 'error'>, {
    userId: user.id,
    outcome: method === 'code' ? 'wrongCode' : 'wrongPassword',
    method,
    ipAddress: request.ip,
    userAgent: request.headers['user-agent'] ?? null,
  })
}

export function findSignIns(
  db: Pick<Services['db'], 'select'>,
  { userId, before, limit }: { userId?: string; before?: string; limit: number },
) {
  return db
    .select({
      id: signIns.id,
      userId: signIns.userId,
      userName: users.name,
      outcome: signIns.outcome,
      method: signIns.method,
      ipAddress: signIns.ipAddress,
      userAgent: signIns.userAgent,
      createdAt: signIns.createdAt,
    })
    .from(signIns)
    .innerJoin(users, eq(users.id, signIns.userId))
    .where(
      and(
        userId ? eq(signIns.userId, userId) : undefined,
        before ? lt(signIns.id, before) : undefined,
      ),
    )
    .orderBy(desc(signIns.id))
    .limit(limit)
}

const lastWrites = new Map<string, number>()

/** Đánh dấu người này vừa dùng app. Mỗi người chỉ ghi vài phút một lần để không làm chậm app. */
export async function markSeen({ db }: Services, userId: string) {
  const now = Date.now()
  if (now - (lastWrites.get(userId) ?? 0) < SEEN_GAP_MS) return
  lastWrites.set(userId, now)
  const stale = or(isNull(users.lastSeenAt), lt(users.lastSeenAt, new Date(now - SEEN_GAP_MS)))
  await db
    .update(users)
    .set({ lastSeenAt: new Date(now) })
    .where(and(eq(users.id, userId), stale))
}
