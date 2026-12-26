import { type Db, members, type Tx } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { notFound } from '../kernel/errors'
import { stillInside } from './base-readers'

export async function isMember(tx: Db | Tx, conversationId: string, userId: string) {
  const [row] = await tx
    .select({ userId: members.userId })
    .from(members)
    .where(
      and(eq(members.conversationId, conversationId), eq(members.userId, userId), stillInside(tx)),
    )
  return Boolean(row)
}

/** Người ngoài cuộc trò chuyện nhận "không tìm thấy", để không lộ là nó có tồn tại. */
export async function assertMember(tx: Tx, conversationId: string, userId: string) {
  if (!(await isMember(tx, conversationId, userId))) throw notFound('cuộc trò chuyện')
}
