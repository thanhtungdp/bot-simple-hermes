import { createTranslator, previewOf } from '@simple/i18n'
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

const placeOf = (conversationId: string, threadId: string | null) =>
  threadId ? `/c/${conversationId}/t/${threadId}` : `/c/${conversationId}`

/**
 * Viết nội dung theo dữ liệu mới nhất và ngôn ngữ của người nhận. Trả về rỗng khi không cần báo
 * nữa: đã đọc, đã có người duyệt, hoặc đã rời kênh.
 */
export async function contentOf(
  { db }: Services,
  { userId, kind, refId }: QueuedPush,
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
    const seen = await findReadSeq(db, conversation.id, userId)
    if (seen === undefined || seen >= message.seq) return undefined
    const files = (await filesOfMessages(db, [message.id])).get(message.id) ?? []
    const url = placeOf(conversation.id, message.threadId)
    return {
      title:
        conversation.kind === 'channel'
          ? `${message.senderName} · ${conversation.title}`
          : message.senderName,
      body: previewOf({ text: message.text, files }, t),
      url,
      tag: url,
    }
  }
  if (kind === 'failed') {
    const found = await findRunWithAgent(db, refId)
    if (found?.run.status !== 'failed') return undefined
    const { run, agent } = found
    if ((await findReadSeq(db, run.conversationId, userId)) === undefined) return undefined
    const url = placeOf(run.conversationId, run.threadId)
    return { title: agent.name, body: t('push.failed'), url, tag: url }
  }
  if (kind === 'review') {
    const found = await findReview(db, refId)
    if (found?.message.reviewStatus !== 'waiting') return undefined
    const files = (await filesOfMessages(db, [refId])).get(refId) ?? []
    return {
      title: t('push.approval', { name: found.agent.name }),
      body: previewOf({ text: '', files }, t),
      url: '/approvals',
      tag: refId,
    }
  }
  const found = await findApproval(db, refId)
  if (!found || found.approval.decidedAt) return undefined
  const { approval, run, agent } = found
  const inside = (await findReadSeq(db, run.conversationId, userId)) !== undefined
  return {
    title: t(approval.kind === 'question' ? 'push.question' : 'push.approval', {
      name: agent.name,
    }),
    body: previewOf({ text: approval.title, files: [] }, t),
    url: inside ? placeOf(run.conversationId, run.threadId) : '/approvals',
    tag: approval.id,
  }
}
