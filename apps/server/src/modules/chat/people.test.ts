import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

it('hai người chỉ có một cuộc nhắn riêng, người thứ ba không thấy', async () => {
  const [an, binh, chi] = [
    await h.createUser('member'),
    await h.createUser('member'),
    await h.createUser('owner'),
  ]
  const open = (token: string, id: string) => h.call(token, 'POST', `/v1/users/${id}/conversation`)
  const { body: room } = await open(an.token, binh.user.id)
  expect(room).toMatchObject({ kind: 'direct', agent: null, peer: { id: binh.user.id } })
  const { body: same } = await open(binh.token, an.user.id)
  expect(same).toMatchObject({ id: room.id, peer: { id: an.user.id }, memberCount: 1 })
  expect((await open(an.token, an.user.id)).status).toBe(400)

  const path = `/v1/conversations/${room.id}/messages`
  expect((await h.call(an.token, 'POST', path, { text: 'Chào Bình' })).status).toBe(200)
  expect((await h.call(binh.token, 'GET', path)).body.items).toMatchObject([{ text: 'Chào Bình' }])
  expect((await h.call(chi.token, 'GET', path)).status).toBe(404)
  const ttl = { ttlHours: 24 }
  const change = await h.call(binh.token, 'POST', `/v1/conversations/${room.id}/ttl`, ttl)
  expect(change.body.ttlHours).toBe(24)
})
