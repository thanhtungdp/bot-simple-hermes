import { signIns, users } from '@simple/db'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Services } from '../../platform/services'
import { findUserByEmail } from '../users'

const SEEN_GAP_MS = 5 * 60_000
const MAX_AGENT = 300
const OUTCOMES: Record<number, (typeof signIns.$inferInsert)['outcome']> = {
  200: 'ok',
  401: 'wrongPassword',
  403: 'disabled',
}
const Body = z.object({ email: z.string().trim().toLowerCase() })

/** Ghi lại một lần đăng nhập. Ghi lỗi thì chỉ báo log, người dùng vẫn vào được. */
export async function recordSignIn(services: Services, request: FastifyRequest, status: number) {
  const outcome = OUTCOMES[status]
  const email = Body.safeParse(request.body).data?.email
  if (!outcome || !email) return
  try {
    const user = await findUserByEmail(services.db, email)
    if (!user) return
    await services.db.insert(signIns).values({
      userId: user.id,
      outcome,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']?.slice(0, MAX_AGENT) ?? null,
    })
  } catch (error) {
    request.log.error({ err: error }, 'Không ghi được lịch sử đăng nhập')
  }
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
