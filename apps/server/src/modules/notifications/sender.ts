import { generateRequestDetails } from 'web-push'
import type { Logger } from '../../platform/logger'
import { createLoop } from '../../platform/loop'
import type { Services } from '../../platform/services'
import { contentOf, type PushContent } from './content'
import {
  claimPushes,
  findTargets,
  type PushTarget,
  type QueuedPush,
  removeSubscription,
} from './notifications.repo'
import { type VapidDetails, vapidDetails } from './vapid'

const TIMEOUT_MS = 10_000
/** Máy đang tắt mạng thì dịch vụ thông báo giữ hộ tối đa một ngày. */
const TTL_SECONDS = 86_400
/** Worker nghỉ lâu rồi chạy lại thì không dội một loạt thông báo cũ. */
const STALE_MS = 600_000
/** Trình duyệt đã gỡ app hoặc tắt thông báo. */
const GONE = [404, 410]

/** Nội dung được mã hóa riêng cho từng trình duyệt, dịch vụ thông báo ở giữa không đọc được. */
async function deliver(target: PushTarget, content: PushContent, vapid: VapidDetails) {
  const { endpoint, p256dh, auth } = target
  const request = generateRequestDetails(
    { endpoint, keys: { p256dh, auth } },
    JSON.stringify(content),
    { vapidDetails: vapid, TTL: TTL_SECONDS, urgency: 'high' },
  )
  const { 'Content-Length': _, ...headers } = request.headers
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: Object.entries(headers).map(([key, value]): [string, string] => [key, String(value)]),
    body: new Uint8Array(request.body),
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  await response.body?.cancel()
  return response.status
}

/** Gửi mọi thông báo đã đến giờ. Gửi hỏng thì bỏ qua, vì tin vẫn nằm sẵn trong app. */
export function createPushSender(services: Services, log: Logger) {
  const vapid = vapidDetails(services.config)

  const send = async (item: QueuedPush) => {
    if (item.sendAfter.getTime() < Date.now() - STALE_MS) return
    const targets = await findTargets(services.db, item.userId)
    if (targets.length === 0) return
    const content = await contentOf(services, item)
    if (!content) return
    await Promise.all(
      targets.map(async (target) => {
        // Không ghi địa chỉ đầy đủ vào log, vì ai có nó là gửi được thông báo tới máy đó.
        const host = new URL(target.endpoint).host
        try {
          const status = await deliver(target, content, vapid)
          if (GONE.includes(status)) await removeSubscription(services.db, target.sessionId)
          else if (status >= 300) log.warn({ host, status }, 'Dịch vụ thông báo từ chối')
        } catch (error) {
          log.warn({ host, err: error }, 'Không gửi được thông báo')
        }
      }),
    )
  }

  return createLoop(async () => {
    for (;;) {
      const due = await claimPushes(services.db)
      if (due.length === 0) return
      await Promise.all(due.map(send))
    }
  })
}
