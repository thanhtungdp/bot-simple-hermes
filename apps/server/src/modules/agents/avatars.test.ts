import type { Agent, Conversation } from '@simple/contracts'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, startMockHermes } from '../../../test/mock-hermes'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const picture = async (background: string) =>
  (
    await sharp({ create: { width: 90, height: 60, channels: 3, background } })
      .png()
      .toBuffer()
  ).toString('base64')

const statusOf = async (token: string, id: string | null) =>
  (
    await h.app.inject({
      url: `/v1/avatars/${id}`,
      headers: { authorization: `Bearer ${token}` },
    })
  ).statusCode

it('đổi và bỏ ảnh của nhóm và bot, ảnh cũ bị xóa', async () => {
  const hermes = await startMockHermes()
  const owner = await h.createUser('owner')
  const mai = await h.createUser('member')
  const login = { method: 'key', key: MOCK_KEY }
  const { server } = (
    await h.call(owner.token, 'POST', '/v1/agent-servers', {
      name: 'Máy chủ',
      baseUrl: hermes.url,
      login,
      maxConcurrentRuns: 10,
    })
  ).body
  const look = { serverId: server.id, name: 'Bot Kho', color: '#FF9A4D', shape: 'round' }
  const bot: Agent = (await h.call(owner.token, 'POST', '/v1/agents', look)).body
  const room: Conversation = (
    await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Kho',
      memberIds: [mai.user.id],
      agentIds: [bot.id],
    })
  ).body
  hermes.close()
  expect([bot.avatar, room.avatar]).toEqual([null, null])

  const roomPath = `/v1/conversations/${room.id}`
  const botPath = `/v1/agents/${bot.id}`
  const avatar = await picture('#0059DB')
  const first = (await h.call(owner.token, 'PATCH', roomPath, { avatar })).body.avatar
  const face = (await h.call(owner.token, 'PATCH', botPath, { avatar })).body.avatar

  // Thành viên thường thấy cả hai ảnh, nhưng không đổi được.
  const seen: Conversation[] = (await h.call(mai.token, 'GET', '/v1/conversations')).body.items
  const mine = seen.find(({ id }) => id === room.id)
  expect(mine).toMatchObject({ title: 'Kho', avatar: first })
  expect(mine?.agents[0]?.avatar).toBe(face)
  expect(await statusOf(mai.token, first)).toBe(200)
  expect(await statusOf(mai.token, face)).toBe(200)
  expect((await h.call(mai.token, 'PATCH', roomPath, { avatar })).status).toBe(403)
  expect((await h.call(mai.token, 'PATCH', botPath, { avatar })).status).toBe(403)

  // Đổi tên thì ảnh còn nguyên, đổi ảnh thì ảnh cũ mất.
  const renamed = await h.call(owner.token, 'PATCH', roomPath, { title: 'Kho mới' })
  expect(renamed.body.avatar).toBe(first)
  const next = await h.call(owner.token, 'PATCH', roomPath, { avatar: await picture('#FF0000') })
  expect(next.body.avatar).not.toBe(first)
  expect(await statusOf(mai.token, first)).toBe(404)
  const bare = await h.call(owner.token, 'PATCH', botPath, { avatar: null })
  expect(bare.body).toMatchObject({ avatar: null, name: 'Bot Kho' })
  expect(await statusOf(mai.token, face)).toBe(404)
  const broken = await h.call(owner.token, 'PATCH', roomPath, { avatar: 'aGVsbG8=' })
  expect(broken.status).toBe(400)
})
