import type { Agent, Message, PendingReview } from '@simple/contracts'
import { agentRuns } from '@simple/db'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import {
  MOCK_LOGIN,
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'
import { createJobs, type Jobs } from '../../jobs'

let h: Harness
let hermes: MockDashboard
let jobs: Jobs
let owner: Awaited<ReturnType<Harness['createUser']>>
let mai: typeof owner

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())
beforeEach(async () => {
  await h.services.db.delete(agentRuns)
  hermes = await startMockDashboard()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  return async () => {
    await jobs.close()
    hermes.close()
  }
})

const messagesOf = async (id: string): Promise<Message[]> =>
  (await h.call(mai.token, 'GET', `/v1/conversations/${id}/messages`)).body.items

/** Mai nhờ bot làm báo giá trong cuộc nhắn riêng, bot trả về một file. */
async function quote(approver: Agent['approver']) {
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Hermes',
    baseUrl: hermes.url,
    login: MOCK_LOGIN,
  })
  const { body: bot } = await h.call(owner.token, 'POST', '/v1/agents', {
    serverId: body.server.id,
    name: 'Bot Báo giá',
    color: '#FF9A4D',
    shape: 'round',
    reviewFiles: true,
  })
  await h.call(owner.token, 'PATCH', `/v1/agents/${bot.id}`, { approver })
  const { body: room } = await h.call(mai.token, 'POST', `/v1/agents/${bot.id}/conversation`)
  await h.call(mai.token, 'POST', `/v1/conversations/${room.id}/messages`, { text: 'Làm báo giá' })
  await jobs.drain()
  const prompt = await hermes.called('prompt.submit')
  expect(prompt.text).toContain('approve every file')
  await hermes.called('prompt.receipt')
  hermes.emit('message.complete', {
    text: 'Xong rồi ạ\nMEDIA:/tmp/bao gia.csv',
    outcome: 'completed',
  })
  for (let i = 0; i < 200 && (await messagesOf(room.id)).length < 2; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  const message = (await messagesOf(room.id))[1]
  if (!message) throw new Error('Bot chưa trả lời')
  return { room, message, path: `/v1/messages/${message.id}/review` }
}

it('quản trị duyệt được file ở nơi mình không tham gia, rồi bot nhận việc gửi đi', async () => {
  const { room, message, path } = await quote('managers')
  expect(message.review).toEqual({ status: 'waiting', by: null, at: null })
  expect((await h.call(mai.token, 'POST', path, { approve: true })).status).toBe(403)
  expect((await h.call(mai.token, 'GET', '/v1/reviews')).body.items).toEqual([])

  const { items } = (await h.call(owner.token, 'GET', '/v1/reviews')).body
  const pending = (items as PendingReview[]).find((item) => item.message.id === message.id)
  expect(pending).toMatchObject({ requestedBy: mai.user.name, agent: { name: 'Bot Báo giá' } })
  const file = `/v1/files/${message.files[0]?.id}`
  expect((await h.call(owner.token, 'GET', file)).status).toBe(200)

  expect((await h.call(owner.token, 'POST', path, { approve: true })).body.review).toMatchObject({
    status: 'approved',
    by: owner.user.name,
  })
  expect((await h.call(owner.token, 'GET', file)).status).toBe(404)
  expect((await h.call(owner.token, 'POST', path, { approve: true })).status).toBe(409)
  const last = (await messagesOf(room.id)).at(-1)
  expect(last?.text).toBe('Đã duyệt bao gia.csv. Gửi đi giúp mình nhé.')
  await jobs.drain()
  const { body } = await h.call(mai.token, 'GET', `/v1/conversations/${room.id}/runs`)
  expect(body.items).toHaveLength(2)
})

it('khóa API không tự duyệt được cho người giao việc', async () => {
  const own = await quote('requester')
  expect((await h.call(mai.token, 'POST', own.path, { approve: true })).status).toBe(403)
  expect((await h.call(owner.token, 'POST', own.path, { approve: true })).status).toBe(404)
})

it('trả lại thì phải nói sửa gì, và bot nhận được lời đó', async () => {
  const { room, path } = await quote('managers')
  expect((await h.call(owner.token, 'POST', path, { approve: false })).status).toBe(400)
  await h.call(owner.token, 'POST', path, { approve: false, note: 'thêm VAT' })
  const all = await messagesOf(room.id)
  expect(all[1]?.review?.status).toBe('returned')
  expect(all.at(-1)?.text).toBe('Sửa lại bao gia.csv giúp mình: thêm VAT')
})
