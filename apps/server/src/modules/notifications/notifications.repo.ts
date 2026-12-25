import {
  agentRuns,
  agents,
  approvals,
  conversations,
  type Db,
  members,
  messages,
  pushDevices,
  pushQueue,
  pushReceipts,
  pushSubscriptions,
  sessions,
  type Tx,
  users,
} from '@simple/db'
import { and, asc, eq, gt, inArray, isNull, lte } from 'drizzle-orm'
import { statesFor } from '../chat'

export type QueuedPush = typeof pushQueue.$inferSelect
export type PushTarget = Pick<
  typeof pushSubscriptions.$inferSelect,
  'sessionId' | 'endpoint' | 'p256dh' | 'auth'
>

/** Mỗi trình duyệt một địa chỉ. Đăng nhập lại trên cùng máy thì địa chỉ chuyển sang phiên mới. */
export async function saveSubscription(tx: Tx, target: PushTarget) {
  const { sessionId, ...values } = target
  await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, values.endpoint))
  await tx
    .insert(pushSubscriptions)
    .values(target)
    .onConflictDoUpdate({ target: pushSubscriptions.sessionId, set: values })
}

export const removeSubscription = (db: Db | Tx, sessionId: string) =>
  db.delete(pushSubscriptions).where(eq(pushSubscriptions.sessionId, sessionId))

export type PushDevice = Pick<typeof pushDevices.$inferSelect, 'token' | 'platform'>

export async function saveDevice(tx: Tx, device: PushDevice & { sessionId: string }) {
  const { sessionId, ...values } = device
  await tx.delete(pushDevices).where(eq(pushDevices.token, values.token))
  await tx
    .insert(pushDevices)
    .values(device)
    .onConflictDoUpdate({ target: pushDevices.sessionId, set: values })
}

export const removeDeviceOf = (tx: Tx, sessionId: string) =>
  tx.delete(pushDevices).where(eq(pushDevices.sessionId, sessionId))

export const removeDevices = (db: Db, tokens: string[]) =>
  db.delete(pushDevices).where(inArray(pushDevices.token, tokens))

export const findDevices = (db: Db, userId: string): Promise<PushDevice[]> =>
  db
    .select({ token: pushDevices.token, platform: pushDevices.platform })
    .from(pushDevices)
    .innerJoin(sessions, eq(sessions.id, pushDevices.sessionId))
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))

export const saveReceipts = (db: Db, receipts: (typeof pushReceipts.$inferInsert)[]) =>
  db.insert(pushReceipts).values(receipts).onConflictDoNothing()

/** Mỗi biên nhận chỉ hỏi một lần. */
export function claimReceipts(db: Db, limit: number) {
  const due = db
    .select({ id: pushReceipts.ticketId })
    .from(pushReceipts)
    .where(lte(pushReceipts.checkAfter, new Date()))
    .limit(limit)
    .for('update', { skipLocked: true })
  return db.delete(pushReceipts).where(inArray(pushReceipts.ticketId, due)).returning()
}

export const findTargets = (db: Db, userId: string): Promise<PushTarget[]> =>
  db
    .select({
      sessionId: pushSubscriptions.sessionId,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions)
    .innerJoin(sessions, eq(sessions.id, pushSubscriptions.sessionId))
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))

/** Nhận việc bằng cách xóa khỏi hàng đợi: thà lỡ một thông báo còn hơn báo hai lần. */
export async function claimPushes(db: Db, limit = 50): Promise<QueuedPush[]> {
  const due = db
    .select({ id: pushQueue.id })
    .from(pushQueue)
    .where(lte(pushQueue.sendAfter, new Date()))
    .orderBy(asc(pushQueue.sendAfter))
    .limit(limit)
    .for('update', { skipLocked: true })
  return db.delete(pushQueue).where(inArray(pushQueue.id, due)).returning()
}

export async function findReader(db: Db, userId: string) {
  const [user] = await db
    .select({ id: users.id, locale: users.locale })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  return user
}

/**
 * Số thứ tự đã đọc của người này ở nơi có tin, hoặc rỗng nếu họ không ở trong cuộc trò chuyện.
 * Kênh có topic thì mỗi topic có chỗ đã đọc riêng.
 */
export async function findReadSeq(
  db: Db,
  place: { conversationId: string; topicId: string | null },
  userId: string,
) {
  const { conversationId } = place
  const [row] = await db
    .select({ seq: members.lastReadSeq })
    .from(members)
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)))
  if (!row) return undefined
  const state = (await statesFor(db, place)).find((item) => item.userId === userId)
  return Math.max(row.seq, state?.seq ?? 0)
}

export async function findMessage(db: Db, id: string) {
  const [row] = await db
    .select({ message: messages, conversation: conversations })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(eq(messages.id, id))
  return row
}

export async function findRunWithAgent(db: Db | Tx, id: string) {
  const [row] = await db
    .select({ run: agentRuns, agent: agents, topicId: messages.topicId })
    .from(agentRuns)
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .where(eq(agentRuns.id, id))
  return row
}

export async function findApproval(db: Db | Tx, id: string) {
  const [row] = await db
    .select({ approval: approvals, run: agentRuns, agent: agents, topicId: messages.topicId })
    .from(approvals)
    .innerJoin(agentRuns, eq(agentRuns.id, approvals.runId))
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .where(eq(approvals.id, id))
  return row
}
