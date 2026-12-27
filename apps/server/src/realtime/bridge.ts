import { type LiveMessage, Message } from '@simple/contracts'
import { conversations, listen, members, messages, outbox } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { findApprovers, findRun } from '../modules/agents'
import { reactionsOf, toMessages } from '../modules/chat'
import { readersAmong } from '../modules/tables'
import { stillInside } from '../platform/base-readers'
import { LIVE_CHANNEL, type LiveNotice } from '../platform/live'
import type { Logger } from '../platform/logger'
import { EVENTS_CHANNEL } from '../platform/outbox'
import type { Services } from '../platform/services'
import type { Hub } from './hub'

/** Nối lời báo từ PostgreSQL tới các màn hình đang mở của đúng những người trong cuộc trò chuyện. */
export function startBridge(services: Services, hub: Hub, log: Logger) {
  const { db, config } = services

  const publish = async (conversationId: string, message: LiveMessage) => {
    const rows = await db
      .select({ userId: members.userId })
      .from(members)
      .where(and(eq(members.conversationId, conversationId), stillInside(db)))
    hub.publish(
      rows.map((row) => row.userId),
      message,
    )
  }

  const onEvent = async (id: string) => {
    if (!id || hub.isEmpty()) return
    const [event] = await db.select().from(outbox).where(eq(outbox.id, id))
    if (event?.type !== 'message.created') return
    const message = Message.parse(event.payload)
    const [room] = await db
      .select({ recordId: conversations.recordId })
      .from(conversations)
      .where(eq(conversations.id, message.conversationId))
    const aside = room?.recordId ? { aside: true } : {}
    await publish(message.conversationId, { type: 'message', message, ...aside })
  }

  const onLive = async (payload: string) => {
    if (hub.isEmpty()) return
    const notice = JSON.parse(payload) as LiveNotice
    if (notice.type === 'access') hub.recheck(notice.userId)
    if (notice.type === 'approvals') {
      hub.publish(await findApprovers(db), { type: 'approvals' })
    }
    if (notice.type === 'conversations') hub.publish(notice.userIds, { type: 'conversations' })
    if (notice.type === 'tables') hub.broadcast({ type: 'tables' })
    if (notice.type === 'chart') hub.broadcast(notice)
    if (notice.type === 'records') {
      const { baseId, tableId, ids } = notice
      // Báo cho cả người không thấy dòng đó, vì dòng vừa rời khỏi phần của họ thì màn hình phải bỏ
      // nó đi. Lời báo chỉ có mã, nội dung thì app hỏi lại và bị lọc như thường.
      hub.publish(await readersAmong(db, { baseId, tableId }, hub.users()), {
        type: 'records',
        tableId,
        ids,
      })
    }
    if (notice.type === 'board') await publish(notice.conversationId, notice)
    if (notice.type === 'typing') await publish(notice.conversationId, notice)
    if (notice.type === 'text') await publish(notice.conversationId, notice)
    if (notice.type === 'reactions') {
      const { conversationId, messageId } = notice
      const reactions = (await reactionsOf(db, [messageId])).get(messageId) ?? []
      await publish(conversationId, { type: 'reactions', conversationId, messageId, reactions })
    }
    if (notice.type === 'review') {
      const { conversationId, messageId } = notice
      const [row] = await db.select().from(messages).where(eq(messages.id, messageId))
      const [message] = row ? await toMessages(db, [row]) : []
      if (message?.review) {
        await publish(conversationId, {
          type: 'review',
          conversationId,
          messageId,
          review: message.review,
        })
      }
    }
    if (notice.type === 'run') {
      const run = await findRun(db, notice.runId)
      if (run) await publish(notice.conversationId, { type: 'run', run })
    }
  }

  // Xử lý lần lượt để chữ của bot tới màn hình đúng thứ tự.
  const inOrder = (handle: (payload: string) => Promise<void>) => {
    let tail = Promise.resolve()
    return (payload: string) => {
      tail = tail
        .then(() => handle(payload))
        .catch((error) => log.error({ err: error }, 'Đẩy sự kiện lỗi'))
    }
  }
  const onError = (error: unknown) => log.warn({ err: error }, 'Mất kết nối nghe sự kiện')
  // Trong lúc mất kết nối có thể đã lỡ sự kiện, nên báo app đồng bộ lại.
  const onReady = () => hub.broadcast({ type: 'resync' })

  const listeners = [
    listen(config.DATABASE_URL, EVENTS_CHANNEL, { onNotify: inOrder(onEvent), onReady, onError }),
    listen(config.DATABASE_URL, LIVE_CHANNEL, { onNotify: inOrder(onLive), onReady, onError }),
  ]
  return { close: () => Promise.all(listeners.map((listener) => listener.close())) }
}
