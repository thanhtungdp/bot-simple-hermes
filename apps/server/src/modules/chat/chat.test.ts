import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

async function conversation(token: string) {
  const { body } = await h.call(token, 'POST', '/v1/conversations', { title: 'Báo giá' })
  return `/v1/conversations/${body.id}/messages`
}

describe('nhắn tin', () => {
  it('đánh số liên tục khi nhiều tin gửi cùng lúc', async () => {
    const { token } = await h.createUser()
    const url = await conversation(token)
    const sent = await Promise.all(
      Array.from({ length: 20 }, (_, i) => h.call(token, 'POST', url, { text: `Tin ${i}` })),
    )
    expect(sent.every((r) => r.status === 200)).toBe(true)
    const { body } = await h.call(token, 'GET', `${url}?afterSeq=0&limit=200`)
    expect(body.items.map((m: { seq: number }) => m.seq)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    )
  })

  it('gửi trùng clientId cùng lúc chỉ ra một tin', async () => {
    const { token } = await h.createUser()
    const url = await conversation(token)
    const sent = await Promise.all(
      Array.from({ length: 5 }, () => h.call(token, 'POST', url, { text: 'Chào', clientId: 'a1' })),
    )
    expect(new Set(sent.map((r) => r.body.id)).size).toBe(1)
    const { body } = await h.call(token, 'GET', url)
    expect(body.items).toHaveLength(1)
  })

  it('lấy phần mới và phần cũ theo số thứ tự', async () => {
    const { token } = await h.createUser()
    const url = await conversation(token)
    for (const text of ['1', '2', '3', '4']) await h.call(token, 'POST', url, { text })
    const texts = async (query: string) =>
      (await h.call(token, 'GET', url + query)).body.items.map((m: { text: string }) => m.text)
    expect(await texts('?limit=2')).toEqual(['3', '4'])
    expect(await texts('?limit=2&beforeSeq=3')).toEqual(['1', '2'])
    expect(await texts('?afterSeq=3')).toEqual(['4'])
  })

  it('người ngoài không đọc và không gửi được', async () => {
    const owner = await h.createUser()
    const url = await conversation(owner.token)
    const stranger = await h.createUser('owner')
    expect((await h.call(stranger.token, 'GET', url)).status).toBe(404)
    expect((await h.call(stranger.token, 'POST', url, { text: 'x' })).status).toBe(404)
  })
})
