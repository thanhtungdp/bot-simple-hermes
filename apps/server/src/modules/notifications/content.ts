import { conversations, type Db } from '@simple/db'
import { createTranslator, previewOf } from '@simple/i18n'
import { eq } from 'drizzle-orm'
import { isMember } from '../../platform/membership'
import { mayCarryLabelled } from '../../platform/sensitivity'
import type { Services } from '../../platform/services'
import { findReview } from '../agents'
import { filesOfMessages } from '../files'
import {
  findApproval,
  findMessage,
  findReader,
  findReadSeq,
  findRunWithAgent,
  type QueuedPush,
} from './notifications.repo'

/** Những gì service worker của app nhận được. */
export interface PushContent {
  title: string
  body: string
  /** Đường dẫn trong app sẽ mở khi bấm. */
  url: string
  /** Thông báo mới cùng nhãn thì thay thông báo cũ, để một cuộc trò chuyện không xếp thành hàng dài. */
  tag: string
}

type Place = { threadId: string | null; topicId: string | null }
/** Bình luận của một dòng thì mở đúng dòng đó, mọi nơi khác mở trong phần chat. */
async function placeOf(db: Db, conversationId: string, { threadId, topicId }: Place) {
  const [room] = await db
    .select({ tableId: conversations.tableId, recordId: conversations.recordId })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
  if (room?.recordId) return `/data/${room.tableId}/r/${room.recordId}?tab=comments`
  if (threadId) return `/c/${conversationId}/t/${threadId}`
  return `/c/${conversationId}${topicId ? `/topic/${topicId}` : ''}`
}

/**
 * Viết nội dung theo dữ liệu mới nhất và ngôn ngữ của người nhận. Trả về rỗng khi không cần báo
 * nữa: đã đọc, đã có người duyệt, hoặc đã rời kênh. `discreet` thì chỉ nêu tên, không kèm nội dung. Nơi
 * có dữ liệu gắn nhãn Nội bộ hoặc Mật thì luôn như vậy, và không nêu cả tên dòng.
 */
export async function contentOf(
  { db }: Services,
  { userId, kind, refId }: QueuedPush,
  discreet = false,
): Promise<PushContent | undefined> {
  const reader = await findReader(db, userId)
  if (!reader) return undefined
  const t = createTranslator(reader.locale)

  if (kind === 'test') {
    return { title: t('push.testTitle'), body: t('push.testBody'), url: '/', tag: 'test' }
  }
  if (kind === 'message') {
    const found = await findMessage(db, refId)
    if (!found) return undefined
    const { message, conversation } = found
    const seen = await findReadSeq(db, message, userId)
    if (seen === undefined || seen >= message.seq) return undefined
    const files = (await filesOfMessages(db, [message.id])).get(message.id) ?? []
    if (!(await isMember(db, conversation.id, userId))) return undefined
    const url = await placeOf(db, conversation.id, message)
    // Tin chuyển tiếp mang chữ của người viết ra nó, không phải của người chuyển.
    const { senderKind: kind, senderId: id } = message
    const author = message.forwardedFrom ?? { kind, id }
    const labelled = await mayCarryLabelled(db, {
      conversationId: conversation.id,
      sender: author,
    })
    return {
      title:
        conversation.kind === 'channel' && !(labelled && conversation.recordId)
          ? `${message.senderName} · ${conversation.title}`
          : message.senderName,
      body:
        discreet || labelled ? t('push.newMessage') : previewOf({ text: message.text, files }, t),
      url,
      tag: url,
    }
  }
  if (kind === 'failed') {
    const found = await findRunWithAgent(db, refId)
    if (found?.run.status !== 'failed') return undefined
    const { run, agent, topicId } = found
    const { conversationId, threadId } = run
    if (!(await isMember(db, conversationId, userId))) return undefined
    const url = await placeOf(db, conversationId, { threadId, topicId })
    return { title: agent.name, body: t('push.failed'), url, tag: url }
  }
  if (kind === 'review') {
    const found = await findReview(db, refId)
    if (found?.message.reviewStatus !== 'waiting') return undefined
    const files = (await filesOfMessages(db, [refId])).get(refId) ?? []
    const labelled = await mayCarryLabelled(db, {
      conversationId: found.message.conversationId,
      sender: { kind: 'agent', id: found.agent.id },
    })
    return {
      title: t('push.approval', { name: found.agent.name }),
      body: discreet || labelled ? t('push.look') : previewOf({ text: '', files }, t),
      url: '/approvals',
      tag: refId,
    }
  }
  const found = await findApproval(db, refId)
  if (!found || found.approval.decidedAt) return undefined
  const { approval, run, agent, topicId } = found
  const { conversationId, threadId } = run
  const labelled = await mayCarryLabelled(db, {
    conversationId,
    sender: { kind: 'agent', id: agent.id },
  })
  const inside = await isMember(db, conversationId, userId)
  return {
    title: t(approval.kind === 'question' ? 'push.question' : 'push.approval', {
      name: agent.name,
    }),
    body: discreet || labelled ? t('push.look') : previewOf({ text: approval.title, files: [] }, t),
    url: inside ? await placeOf(db, conversationId, { threadId, topicId }) : '/approvals',
    tag: approval.id,
  }
}
