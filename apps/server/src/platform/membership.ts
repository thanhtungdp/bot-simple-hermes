import { members, type Tx } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { notFound } from '../kernel/errors'

/** Người ngoài cuộc trò chuyện nhận "không tìm thấy", để không lộ là nó có tồn tại. */
export async function assertMember(tx: Tx, conversationId: string, userId: string) {
  const [row] = await tx
    .select({ userId: members.userId })
    .from(members)
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)))
  if (!row) throw notFound('cuộc trò chuyện')
}
