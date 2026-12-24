import type { Agent, Conversation, Message, Run } from '@simple/contracts'
import { agentRuns } from '@simple/db'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import {
  MOCK_LOGIN,
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'

let h: Harness
let api: MockHermes
let dashboard: MockDashboard
let jobs: Jobs
let owner: Awaited<ReturnType<Harness['createUser']>>
let mai: typeof owner

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())
beforeEach(async () => {
  await h.services.db.delete(agentRuns)
  api = await startMockHermes()
  dashboard = await startMockDashboard()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mai = await h.createUser('member', ['chat.read', 'chat.write'])
  return async () => {
    await jobs.close()
    api.close()
    dashboard.close()
  }
})

async function createBot(viaDashboard: boolean, fields: Partial<Agent>): Promise<Agent> {
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: viaDashboard ? dashboard.url : api.url,
    login: viaDashboard ? MOCK_LOGIN : { method: 'key', key: MOCK_KEY },
    maxConcurrentRuns: 10,
  })
  const input = { serverId: body.server.id, name: 'Bot', color: '#FF9A4D', shape: 'round' }
  return (await h.call(owner.token, 'POST', '/v1/agents', { ...input, ...fields })).body
}
const createChannel = async (agentIds: string[]): Promise<Conversation> => {
  const body = { title: 'Kho', memberIds: [mai.user.id], agentIds }
  return (await h.call(owner.token, 'POST', '/v1/conversations', body)).body
}
const say = async (who: typeof owner, room: string, text: string): Promise<Message> => {
  const { body } = await h.call(who.token, 'POST', `/v1/conversations/${room}/messages`, { text })
  await jobs.drain()
  return body
}
const statuses = async (room: string): Promise<string[]> =>
  (await h.call(owner.token, 'GET', `/v1/conversations/${room}/runs`)).body.items.map(
    (run: Run) => run.status,
  )
async function until(read: () => Promise<unknown>, wanted: unknown) {
  for (let i = 0; i < 200; i++) {
    if (JSON.stringify(await read()) === JSON.stringify(wanted)) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  expect(await read()).toEqual(wanted)
}

it('nhớ cả kênh: các chủ đề chung một mạch, bot biết cả tin ở chủ đề khác', async () => {
  const bot = await createBot(false, { memory: 'channel' })
  const { id } = await createChannel([bot.id])
  await say(owner, id, '@Bot việc một')
  const first = await api.waitForRun(0)
  await say(mai, id, 'Khách vừa đổi ý')
  await say(mai, id, '@Bot việc hai')
  expect(await statuses(id)).toEqual(['running', 'queued'])
  api.finish(first, 'completed', { output: 'xong' })
  const second = await api.waitForRun(1)
  expect(second.sessionId).toBe(first.sessionId)
  expect(second.input).toContain('Khách vừa đổi ý')
})

it('chế độ bỏ việc cũ chỉ bỏ việc của chính người vừa nhắn', async () => {
  const bot = await createBot(false, { memory: 'channel', busyMode: 'interrupt' })
  const { id } = await createChannel([bot.id])
  await say(owner, id, '@Bot của sếp')
  await api.waitForRun(0)
  await say(mai, id, '@Bot của Mai')
  await say(mai, id, '@Bot Mai đổi ý')
  expect(await statuses(id)).toEqual(['running', 'stopped', 'queued'])
})

it('chế độ chen vào: tin mới đi thẳng vào việc đang làm, tin có người khác gửi thì chờ', async () => {
  const bot = await createBot(true, { memory: 'channel', busyMode: 'steer' })
  const { id } = await createChannel([bot.id])
  await say(owner, id, '@Bot báo giá 200 thùng')
  await dashboard.called('prompt.receipt')
  await say(owner, id, '@Bot nhớ cộng VAT')
  await until(() => statuses(id), ['running', 'completed'])
  expect(await dashboard.called('session.steer')).toMatchObject({ text: '@Bot nhớ cộng VAT' })
  await say(mai, id, '@Bot việc của Mai')
  expect(await statuses(id)).toEqual(['running', 'completed', 'queued'])
  dashboard.state.steer = 'rejected'
  await say(owner, id, '@Bot muộn rồi')
  expect((await statuses(id))[3]).toBe('queued')
})

it('quản trị bật tắt skill, người trong nhóm dịch được tin', async () => {
  const bot = await createBot(true, {})
  const path = `/v1/agents/${bot.id}/skills`
  await h.call(owner.token, 'POST', path, { name: 'excel', enabled: false })
  expect((await h.call(owner.token, 'GET', path)).body.items[0]).toMatchObject({ enabled: false })
  expect((await h.call(mai.token, 'GET', path)).status).toBe(403)

  const { id } = await createChannel([bot.id])
  const message = await say(owner, id, 'Good morning')
  const translate = (token: string) =>
    h.call(token, 'POST', `/v1/messages/${message.id}/translate`, { to: 'vi' })
  expect((await translate(mai.token)).body.text).toBe('[Good morning]')
  const stranger = await h.createUser('member', ['chat.read'])
  expect((await translate(stranger.token)).status).toBe(404)
})
