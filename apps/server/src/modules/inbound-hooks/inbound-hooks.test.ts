import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

describe('webhook nhận về', () => {
  it('đẩy tin vào đúng cuộc trò chuyện, chống trùng, rồi thu hồi', async () => {
    const { token } = await h.createUser()
    const { body: conversation } = await h.call(token, 'POST', '/v1/conversations', {
      title: 'Kho',
    })
    const base = `/v1/conversations/${conversation.id}`
    const { body } = await h.call(token, 'POST', `${base}/inbound-hooks`, { name: 'Phần mềm kho' })
    const path = new URL(body.url).pathname

    const payload = { text: 'Hàng đã về' }
    const headers = { 'idempotency-key': 'don-15' }
    const first = await h.call(undefined, 'POST', path, payload, headers)
    const again = await h.call(undefined, 'POST', path, payload, headers)
    expect(again.body.messageId).toBe(first.body.messageId)

    const { body: list } = await h.call(token, 'GET', `${base}/messages`)
    expect(list.items).toMatchObject([
      { text: 'Hàng đã về', sender: { kind: 'webhook', name: 'Phần mềm kho' } },
    ])

    await h.call(token, 'DELETE', `/v1/inbound-hooks/${body.hook.id}`)
    expect((await h.call(undefined, 'POST', path, payload)).status).toBe(404)
    expect(h.lines.join('')).not.toContain(path.split('/').at(-1))
  })
})
