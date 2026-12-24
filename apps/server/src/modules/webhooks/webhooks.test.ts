import { createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { webhookDeliveries, webhooks } from '@simple/db'
import { eq } from 'drizzle-orm'
import { Webhook as Verifier } from 'standardwebhooks'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let receiver: Server
let url: string
let token: string
let status = 200
const received: { headers: IncomingHttpHeaders; body: string }[] = []

beforeAll(async () => {
  receiver = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => {
      received.push({ headers: request.headers, body })
      response.writeHead(status, { location: 'http://127.0.0.1:1/' }).end()
    })
  })
  await new Promise<void>((done) => receiver.listen(0, '127.0.0.1', done))
  const { port } = receiver.address() as AddressInfo
  url = `http://127.0.0.1:${port}/nhan`
  h = await createHarness({ WEBHOOK_ALLOW_INTERNAL: `127.0.0.1:${port}` })
  token = (await h.createUser()).token
})
afterAll(async () => {
  receiver.close()
  await h.close()
})
beforeEach(async () => {
  await h.worker.drain()
  await h.services.db.delete(webhooks)
  received.length = 0
  status = 200
})

const register = async (target = url) =>
  (
    await h.call(token, 'POST', '/v1/webhooks', {
      name: 'Kế toán',
      url: target,
      events: ['message.created'],
    })
  ).body as { webhook: { id: string }; secret: string }

async function send(text: string, headers: Record<string, string> = {}) {
  const { body } = await h.call(token, 'POST', '/v1/conversations', { title: 'Kho' })
  return h.call(token, 'POST', `/v1/conversations/${body.id}/messages`, { text }, headers)
}

const deliveries = (id: string) =>
  h.services.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.webhookId, id))

const makeDue = (id: string) =>
  h.services.db
    .update(webhookDeliveries)
    .set({ nextAttemptAt: new Date(0) })
    .where(eq(webhookDeliveries.webhookId, id))

const verify = (secret: string, index = 0) => {
  const item = received[index]
  if (!item) throw new Error('Chưa nhận được webhook')
  return new Verifier(secret).verify(item.body, item.headers as Record<string, string>)
}

describe('webhook gửi đi', () => {
  it('gửi sự kiện với chữ ký đúng chuẩn', async () => {
    const { webhook, secret } = await register()
    const sent = await send('Đơn hàng mới')
    await h.worker.drain()
    expect(received).toHaveLength(1)
    expect(verify(secret)).toMatchObject({ type: 'message.created', data: { id: sent.body.id } })
    expect(await deliveries(webhook.id)).toMatchObject([{ status: 'delivered', attempts: 1 }])
  })

  it('đổi khóa thì khóa cũ và khóa mới cùng dùng được', async () => {
    const { webhook, secret } = await register()
    const { body } = await h.call(token, 'POST', `/v1/webhooks/${webhook.id}/rotate-secret`)
    await send('Sau khi đổi khóa')
    await h.worker.drain()
    expect(() => verify(secret)).not.toThrow()
    expect(() => verify(body.secret)).not.toThrow()
  })

  it('lỗi thì hẹn gửi lại, gửi lại giữ nguyên webhook-id', async () => {
    const { webhook } = await register()
    status = 500
    await send('Bên nhận đang lỗi')
    await h.worker.drain()
    const [first] = await deliveries(webhook.id)
    expect(first).toMatchObject({ status: 'pending', attempts: 1, lastStatusCode: 500 })
    expect(first?.nextAttemptAt?.getTime()).toBeGreaterThan(Date.now() + 1000)

    status = 200
    await makeDue(webhook.id)
    await h.worker.drain()
    expect(await deliveries(webhook.id)).toMatchObject([{ status: 'delivered', attempts: 2 }])
    expect(received[1]?.headers['webhook-id']).toBe(received[0]?.headers['webhook-id'])
  })

  it('dừng hẳn sau khi hết lượt gửi lại, rồi bấm gửi lại được', async () => {
    const { webhook } = await register()
    status = 503
    await send('Lỗi mãi')
    for (let i = 0; i < 10; i++) {
      await makeDue(webhook.id)
      await h.worker.drain()
    }
    const [failed] = await deliveries(webhook.id)
    expect(failed).toMatchObject({ status: 'failed', attempts: 10, nextAttemptAt: null })

    status = 200
    await h.call(token, 'POST', `/v1/webhook-deliveries/${failed?.id}/resend`)
    await h.worker.drain()
    expect(await deliveries(webhook.id)).toMatchObject([{ status: 'delivered' }])
  })

  it('không đi theo chuyển hướng', async () => {
    const { webhook } = await register()
    status = 302
    await send('Chuyển hướng')
    await h.worker.drain()
    expect(await deliveries(webhook.id)).toMatchObject([{ status: 'pending', lastStatusCode: 302 }])
  })

  it('mã 410 thì tự tắt webhook', async () => {
    const { webhook } = await register()
    status = 410
    await send('Đã bỏ')
    await h.worker.drain()
    const { body } = await h.call(token, 'GET', '/v1/webhooks')
    expect(body.items).toMatchObject([{ id: webhook.id, enabled: false }])
  })

  it('chặn địa chỉ nội bộ, kể cả tên miền trỏ về máy chủ', async () => {
    const blocked = ['http://169.254.169.254/latest', 'http://localhost:9/', 'http://[::1]:9/']
    for (const target of blocked) {
      const { webhook } = await register(target)
      await send('Dò mạng nội bộ')
      await h.worker.drain()
      const [row] = await deliveries(webhook.id)
      expect(row?.lastError, target).toMatch(/nội bộ/)
    }
  })

  it('gửi thử chỉ tới đúng webhook được bấm', async () => {
    const a = await register()
    await register()
    await h.call(token, 'POST', `/v1/webhooks/${a.webhook.id}/test`)
    await h.worker.drain()
    expect(received).toHaveLength(1)
    expect(verify(a.secret)).toMatchObject({ type: 'webhook.test' })
  })

  it('khóa ký được mã hóa khi lưu', async () => {
    const { secret } = await register()
    const rows = await h.services.db.select().from(webhooks)
    expect(JSON.stringify(rows)).not.toContain(secret.replace('whsec_', ''))
  })
})
