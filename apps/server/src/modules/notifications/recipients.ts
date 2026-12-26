import { type EventPayload, type EventType, Message } from '@simple/contracts'
import { conversations, members, messages, pushQueue, type Tx } from '@simple/db'
import { and, eq, or } from 'drizzle-orm'
import { stillInside } from '../../platform/base-readers'
import type { DomainEvent, Subscriber } from '../../platform/dispatcher'
import { findApprovers, findReview } from '../agents'
import { statesFor } from '../chat'
import { findApproval, findRunWithAgent, type QueuedPush } from './notifications.repo'

/** Chờ một chút: ai đang mở cuộc trò chuyện thì đã đọc xong và không cần báo nữa. */
const READ_GRACE_MS = 3_000

type Notice = Pick<QueuedPush, 'kind' | 'refId'> & { userIds: (string | null)[] }

const membersOf = (tx: Tx, conversationId: string) =>
  tx
    .select({ id: members.userId, muted: members.muted })
    .from(members)
    .where(and(eq(members.conversationId, conversationId), stillInside(tx)))

/** Những người đã mở đầu hoặc trả lời trong chủ đề. */
const threadPeople = async (tx: Tx, threadId: string) =>
  (
    await tx
      .selectDistinct({ id: messages.senderId })
      .from(messages)
      .where(
        and(
          or(eq(messages.id, threadId), eq(messages.threadId, threadId)),
          eq(messages.senderKind, 'user'),
        ),
      )
  ).map(({ id }) => id)

/**
 * Cuộc nhắn riêng thì báo mọi tin tới. Trong kênh chỉ báo người thật sự liên quan: người giao việc
 * cho bot, người được gọi bằng @, và người đang theo dõi chủ đề. Tin tự động thì báo cả kênh.
 */
async function readersOf(tx: Tx, message: Message): Promise<(string | null)[]> {
  const { conversationId, sender, runId, threadId, replyTo } = message
  const [conversation] = await tx
    .select({ kind: conversations.kind })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
  const everyone = await membersOf(tx, conversationId)
  const called = message.mentions.filter(({ kind }) => kind === 'user').map(({ id }) => id)
  // Trích dẫn tin của ai thì người đó cũng được báo.
  if (replyTo?.sender.kind === 'user' && replyTo.sender.id) called.push(replyTo.sender.id)
  const topic = await statesFor(tx, message)
  const quiet = new Set(topic.flatMap((state) => (state.muted ? state.userId : [])))
  // Đã tắt thông báo thì chỉ còn báo khi có người gọi đích danh.
  const people = everyone.flatMap(({ id, muted }) =>
    (muted || quiet.has(id)) && !called.includes(id) ? [] : id,
  )
  // Tin của hệ thống là lời nhắc hẹn, cả nhóm đều cần biết.
  if (conversation?.kind === 'direct' || sender.kind === 'system') return people

  if (sender.kind === 'agent') {
    // Không thuộc lượt chạy nào là tin tự động gửi bằng mã của bot, cả nhóm đều cần biết.
    if (!runId) return people
    const requester = (await findRunWithAgent(tx, runId))?.run.requestedBy
    return people.filter((id) => id === requester)
  }
  const following = threadId ? await threadPeople(tx, threadId) : []
  return people.filter((id) => called.includes(id) || following.includes(id))
}

/** File cần quản trị duyệt thì báo thêm cho những người duyệt chưa được báo tin này. */
async function reviewersOf(tx: Tx, message: Message, told: (string | null)[]): Promise<Notice[]> {
  const found = await findReview(tx, message.id)
  if (found?.agent.approver !== 'managers') return []
  const userIds = (await findApprovers(tx)).filter((id) => !told.includes(id))
  return [{ kind: 'review', refId: message.id, userIds }]
}

async function noticesOf(tx: Tx, { type, payload }: DomainEvent): Promise<Notice[]> {
  const as = <T extends EventType>(_: T) => payload as EventPayload<T>
  if (type === 'message.created') {
    const message = Message.parse(payload)
    const readers = await readersOf(tx, message)
    const userIds = readers.filter((id) => id !== message.sender.id)
    const notice: Notice = { kind: 'message', refId: message.id, userIds }
    return message.review ? [notice, ...(await reviewersOf(tx, message, userIds))] : [notice]
  }
  if (type === 'run.failed') {
    const { runId } = as(type)
    const found = await findRunWithAgent(tx, runId)
    return found ? [{ kind: 'failed', refId: runId, userIds: [found.run.requestedBy] }] : []
  }
  if (type === 'approval.requested') {
    const { approvalId } = as(type)
    const found = await findApproval(tx, approvalId)
    if (!found) return []
    const { kind } = found.approval
    const asker = found.run.requestedBy
    const managed = kind === 'rows' || (kind === 'approval' && found.agent.approver === 'managers')
    const approvers = managed ? await findApprovers(tx) : [asker]
    // Xin đọc thêm dòng thì người hỏi không tự duyệt được, nên cũng không cần báo.
    const userIds = kind === 'rows' ? approvers.filter((id) => id !== asker) : approvers
    return [{ kind: 'approval', refId: approvalId, userIds }]
  }
  return []
}

export const queueNotifications: Subscriber = async (tx, events) => {
  const sendAfter = new Date(Date.now() + READ_GRACE_MS)
  for (const event of events) {
    const rows = (await noticesOf(tx, event)).flatMap(({ kind, refId, userIds }) =>
      userIds
        .filter((userId) => userId !== null)
        .map((userId) => ({ userId, kind, refId, sendAfter })),
    )
    if (rows.length > 0) await tx.insert(pushQueue).values(rows)
  }
}
