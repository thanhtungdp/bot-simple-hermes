import type { Agent, Conversation, Message, Run } from '@simple/contracts'
import { agentRuns } from '@simple/db'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let owner: Someone
let mai: Someone
let quote: Agent
let stock: Agent
let channel: Conversation

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const createBot = async (serverId: string, name: string): Promise<Agent> => {
  const input = { serverId, name, color: '#FF9A4D', shape: 'round' }
  return (await h.call(owner.token, 'POST', '/v1/agents', input)).body
}

beforeEach(async () => {
  // Lượt còn dở của bài trước trỏ tới máy chủ đã tắt, để lại thì Worker cứ thử nối.
  await h.services.db.delete(agentRuns)
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: hermes.url,
    login: { method: 'key', key: MOCK_KEY },
    maxConcurrentRuns: 10,
  })
  quote = await createBot(body.server.id, 'Bot Báo giá')
  stock = await createBot(body.server.id, 'Bot Kho')
  channel = (
    await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Kinh doanh',
      memberIds: [mai.user.id],
      agentIds: [quote.id, stock.id],
    })
  ).body
  return async () => {
    await jobs.close()
    hermes.close()
  }
})

const base = () => `/v1/conversations/${channel.id}`
const say = async (who: Someone, text: string, threadId?: string): Promise<Message> => {
  const { body } = await h.call(who.token, 'POST', `${base()}/messages`, { text, threadId })
  await jobs.drain()
  return body
}
const messages = async (): Promise<Message[]> =>
  (await h.call(mai.token, 'GET', `${base()}/messages`)).body.items
const runs = async (): Promise<Run[]> =>
  (await h.call(mai.token, 'GET', `${base()}/runs`)).body.items
const untilMessages = async (count: number) => {
  for (let i = 0; i < 200; i++) {
    const list = await messages()
    if (list.length >= count) return list
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error(`Không đủ ${count} tin`)
}

describe('kênh nhóm', () => {
  it('chỉ bot được gọi mới làm, và trả lời trong chủ đề', async () => {
    await say(mai, 'Khách Hoa Sen cần 200 thùng')
    expect(await runs()).toEqual([])

    const ask = await say(owner, '@bot báo giá làm giúp nhé, @Bot Kho xem còn hàng không')
    expect(ask.mentions.map(({ name }) => name)).toEqual(['Bot Báo giá', 'Bot Kho'])
    const [first, second] = [await hermes.waitForRun(0), await hermes.waitForRun(1)]
    expect(first.input).toContain('Khách Hoa Sen cần 200 thùng')
    expect(first.sessionId).not.toBe(second.sessionId)
    hermes.finish(first, 'completed', { output: 'Đây là báo giá' })
    const list = await untilMessages(3)
    expect(list[2]).toMatchObject({ text: 'Đây là báo giá', threadId: ask.id })
    hermes.finish(second, 'completed', { output: 'Còn hàng' })
  })

  it('một người với một bot trong chủ đề thì không cần gọi lại, thêm người thì phải gọi', async () => {
    const ask = await say(mai, '@Bot Kho còn bao nhiêu?')
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'Còn 300' })
    await untilMessages(2)

    await say(mai, 'Trừ 200 đi', ask.id)
    const next = await hermes.waitForRun(1)
    expect(next.input).toContain('Trừ 200 đi')
    expect(next.input).not.toContain('Còn 300')
    hermes.finish(next, 'completed', { output: 'Còn 100' })
    await untilMessages(4)

    await say(owner, 'Để anh xem', ask.id)
    await say(mai, 'Vâng anh', ask.id)
    expect(await runs()).toHaveLength(2)
  })

  it('chủ đề chỉ có một tầng và chỉ trong đúng kênh', async () => {
    const root = await say(mai, 'Mở đầu')
    const reply = await say(owner, 'Trả lời', root.id)
    const send = (threadId: string, url = base()) =>
      h.call(owner.token, 'POST', `${url}/messages`, { text: 'x', threadId })
    expect((await send(reply.id)).status).toBe(400)
    const other = await h.call(owner.token, 'POST', '/v1/conversations', { title: 'Khác' })
    expect((await send(root.id, `/v1/conversations/${other.body.id}`)).status).toBe(404)
  })

  it('nhắn riêng với bot cũng mở được luồng, bot biết tin mở đầu và nhớ riêng từng luồng', async () => {
    const direct = (await h.call(mai.token, 'POST', `/v1/agents/${quote.id}/conversation`)).body
    const url = `/v1/conversations/${direct.id}/messages`
    const send = async (body: object): Promise<Message> => {
      const sent = (await h.call(mai.token, 'POST', url, { ...body })).body
      await jobs.drain()
      return sent
    }
    const root = await send({ text: 'Báo giá thùng carton' })
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'Giá 12.000đ' })
    const items = async (): Promise<Message[]> => (await h.call(mai.token, 'GET', url)).body.items
    await expect.poll(async () => (await items()).length).toBe(2)
    const answer = (await items())[1]

    await send({ text: 'Đã gồm VAT chưa?', threadId: answer?.id })
    const side = await hermes.waitForRun(1)
    expect(side.input).toContain('side thread')
    expect(side.input).toContain('Giá 12.000đ')
    hermes.finish(side, 'completed', { output: 'Chưa ạ' })
    await expect.poll(async () => (await items()).length).toBe(4)
    expect((await items())[3]).toMatchObject({ text: 'Chưa ạ', threadId: answer?.id })
    expect(root.threadId).toBeNull()
  })

  it('quản lý đổi được icon và màu mà không đụng tới tên', async () => {
    const { title } = (await h.call(owner.token, 'GET', '/v1/conversations')).body.items.find(
      (item: { id: string }) => base().endsWith(item.id),
    )
    const look = { icon: '🚀', color: 'sunset' }
    const change = (body: object) => h.call(owner.token, 'PATCH', base(), { ...body })
    expect((await change({ look })).body).toMatchObject({ title, look })
    expect((await change({ title: 'Tên mới' })).body).toMatchObject({ title: 'Tên mới', look })
    expect((await change({ look: null })).body.look).toBeNull()
    expect((await change({ look: { icon: 'chữ', color: 'sunset' } })).status).toBe(400)
    expect((await change({ look: { icon: '🚀', color: 'url(x)' } })).status).toBe(400)
    expect((await change({})).status).toBe(400)
    expect((await h.call(mai.token, 'PATCH', base(), { look })).status).toBe(403)
  })

  it('ai cũng thêm được người, chỉ người tạo hoặc quản trị bớt được người khác', async () => {
    const tuan = await h.createUser('member')
    const change = async (who: Someone, body: object) =>
      (await h.call(who.token, 'POST', `${base()}/members`, { ...body })).status
    expect(await change(tuan, { addUsers: [tuan.user.id] })).toBe(404)
    expect(await change(mai, { addUsers: [tuan.user.id] })).toBe(200)
    expect(await change(mai, { removeUsers: [tuan.user.id] })).toBe(403)
    expect(await change(mai, { removeAgents: [stock.id] })).toBe(403)
    expect((await h.call(mai.token, 'PATCH', base(), { title: 'Của Mai' })).status).toBe(403)
    expect(await change(owner, { removeUsers: [tuan.user.id] })).toBe(200)
    expect((await h.call(tuan.token, 'GET', `${base()}/messages`)).status).toBe(404)
    expect(await change(mai, { removeUsers: [mai.user.id] })).toBe(200)
    expect((await h.call(mai.token, 'GET', `${base()}/messages`)).status).toBe(404)
  })

  it('không cho hai bot trùng tên trong một kênh', async () => {
    const twin = await createBot(quote.serverId, 'bot báo giá')
    const { status } = await h.call(owner.token, 'POST', `${base()}/members`, {
      addAgents: [twin.id],
    })
    expect(status).toBe(409)
  })
})
