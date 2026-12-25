import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import type { Db } from '@simple/db'
import type { Logger } from '../../platform/logger'
import type { PushContent } from './content'
import { claimReceipts, type PushDevice, removeDevices, saveReceipts } from './notifications.repo'

const API = 'https://exp.host/--/api/v2/push'
const TIMEOUT_MS = 10_000
/** Expo nhận tối đa 100 thông báo mỗi lần gọi. */
const BATCH = 100
const RECEIPT_BATCH = 1_000
/** Expo khuyên chờ 15 phút rồi mới hỏi biên nhận. */
const RECEIPT_AFTER_MS = 15 * 60_000
/** Chờ bao lâu trước mỗi lần thử lại khi Expo quá tải hoặc mất mạng. */
const RETRY_MS = [1_000, 4_000]
const TTL_SECONDS = 86_400
/** Cả thông báo không được quá 4 KB, mà một chữ có dấu tới 3 byte. */
const MAX_BODY = 500
/** Mã báo app đã bị gỡ hoặc người dùng đã tắt thông báo. */
const GONE = 'DeviceNotRegistered'
/** Tên kênh thông báo mà app tạo sẵn trên Android. */
const ANDROID_CHANNEL = 'messages'

export interface PhoneNotice {
  device: PushDevice
  content: PushContent
}
interface Receipt {
  status: 'ok' | 'error'
  id?: string
  details?: { error?: string }
}

/** Apple chỉ nhận nhãn tới 64 byte, ngắn hơn đường dẫn của một luồng trả lời. */
const shortTag = (tag: string) => createHash('sha256').update(tag).digest('base64url')

const messageOf = ({ device, content }: PhoneNotice) => {
  const { title, body, url, tag } = content
  return {
    to: device.token,
    title,
    body: body.slice(0, MAX_BODY),
    data: { url },
    priority: 'high',
    ttl: TTL_SECONDS,
    ...(device.platform === 'android'
      ? { channelId: ANDROID_CHANNEL, tag }
      : { sound: 'default', threadId: url, collapseId: shortTag(tag) }),
  }
}

const temporary = (status: number) => status === 429 || status >= 500

/** Gửi tới điện thoại qua Expo, Expo chuyển tiếp cho Google và Apple. */
export function createExpoPush(db: Db, log: Logger) {
  /** Trả về mã trạng thái và nội dung, hoặc rỗng khi thử mãi vẫn không tới được. */
  const call = async <T>(path: string, body: unknown): Promise<{ status: number; data?: T }> => {
    for (const pause of [...RETRY_MS, null]) {
      const response = await fetch(`${API}/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => undefined)
      const status = response?.status ?? 0
      if (response?.ok) {
        const { data } = (await response.json().catch(() => ({}))) as { data?: T }
        return { status, ...(data && { data }) }
      }
      await response?.body?.cancel()
      if (pause === null || !(status === 0 || temporary(status))) return { status }
      await wait(pause)
    }
    return { status: 0 }
  }

  const sendBatch = async (notices: PhoneNotice[]): Promise<void> => {
    const { status, data } = await call<Receipt[]>('send', notices.map(messageOf))
    if (!data) {
      const refused = status >= 400 && !temporary(status)
      // Một mã sai làm Expo từ chối cả lô, nên gửi riêng từng cái để máy khác vẫn nhận được.
      if (refused && notices.length > 1) {
        for (const notice of notices) await sendBatch([notice])
      } else log.warn({ status, count: notices.length }, 'Expo không nhận thông báo')
      return
    }
    const gone: string[] = []
    const receipts = notices.flatMap(({ device: { token } }, index) => {
      const ticket = data[index]
      if (ticket?.status === 'ok' && ticket.id) {
        return { ticketId: ticket.id, token, checkAfter: new Date(Date.now() + RECEIPT_AFTER_MS) }
      }
      if (ticket?.details?.error === GONE) gone.push(token)
      else log.warn({ reason: ticket?.details?.error }, 'Expo từ chối một thông báo')
      return []
    })
    if (gone.length > 0) await removeDevices(db, gone)
    if (receipts.length > 0) await saveReceipts(db, receipts)
  }

  return {
    send: async (notices: PhoneNotice[]) => {
      for (let from = 0; from < notices.length; from += BATCH) {
        await sendBatch(notices.slice(from, from + BATCH))
      }
    },
    /** Hỏi xem các thông báo gửi lúc trước có tới được Google và Apple không. */
    checkReceipts: async () => {
      const due = await claimReceipts(db, RECEIPT_BATCH)
      if (due.length === 0) return
      const ids = due.map(({ ticketId }) => ticketId)
      const { data } = await call<Record<string, Receipt>>('getReceipts', { ids })
      const gone: string[] = []
      const reasons = new Set<string>()
      for (const { ticketId, token } of due) {
        const error = data?.[ticketId]?.details?.error
        if (error === GONE) gone.push(token)
        else if (error) reasons.add(error)
      }
      if (gone.length > 0) await removeDevices(db, gone)
      // Thường là khóa Firebase hoặc Apple trên Expo bị sai, người quản trị cần biết.
      if (reasons.size > 0) {
        log.warn({ reasons: [...reasons] }, 'Google hoặc Apple không nhận thông báo')
      }
    },
  }
}
