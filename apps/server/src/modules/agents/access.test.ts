import type { Agent, Conversation, PendingApproval, Run } from '@simple/contracts'
import { agentRuns, approvals } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'
import { issueApiKey } from '../api-keys'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let owner: Someone
let mai: Someone
let bot: Agent

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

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
  const input = { serverId: body.server.id, name: 'Bot Kho', color: '#FF9A4D', shape: 'round' }
  bot = (await h.call(owner.token, 'POST', '/v1/agents', input)).body
  return async () => {
    await jobs.close()
    hermes.close()
  }
})

const update = (change: object) =>
  h.call(owner.token, 'PATCH', `/v1/agents/${bot.id}`, { ...change })
const open = async (who: Someone): Promise<Conversation> =>
  (await h.call(who.token, 'POST', `/v1/agents/${bot.id}/conversation`)).body

describe('ai được dùng bot', () => {
  it('bot giới hạn chỉ người được chọn và quản trị thấy, thu quyền có hiệu lực ngay', async () => {
    const tuan = await h.createUser('member')
    const sees = async (who: Someone) =>
      (await h.call(who.token, 'GET', '/v1/agents')).body.items.some((a: Agent) => a.id === bot.id)
    await update({ access: 'restricted', userIds: [mai.user.id] })
    expect([await sees(owner), await sees(mai), await sees(tuan)]).toEqual([true, true, false])
    const denied = await h.call(tuan.token, 'POST', `/v1/agents/${bot.id}/conversation`)
    expect(denied.status).toBe(404)

    const { id } = await open(mai)
    await update({ userIds: [] })
    const send = await h.call(mai.token, 'POST', `/v1/conversations/${id}/messages`, { text: 'Ơi' })
    expect(send.status).toBe(403)
    expect(send.body.error.message).toContain('Bot Kho')
  })

  it('ở cùng kênh nhưng chưa được dùng thì không gọi được bot', async () => {
    await update({ access: 'restricted', userIds: [] })
    const channel = await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Kho',
      memberIds: [mai.user.id],
      agentIds: [bot.id],
    })
    const say = async (who: Someone) =>
      (
        await h.call(who.token, 'POST', `/v1/conversations/${channel.body.id}/messages`, {
          text: '@Bot Kho còn hàng không?',
        })
      ).status
    expect([await say(mai), await say(owner)]).toEqual([403, 200])
  })

  it('chỉ quản trị sửa được bot', async () => {
    const response = await h.call(mai.token, 'PATCH', `/v1/agents/${bot.id}`, { name: 'Của Mai' })
    expect(response.status).toBe(403)
  })
})

describe('ai duyệt lệnh', () => {
  const askRisky = async (who: Someone) => {
    const { id } = await open(who)
    await h.call(who.token, 'POST', `/v1/conversations/${id}/messages`, { text: 'Dọn kho' })
    await jobs.drain()
    const run = await hermes.waitForRun(0)
    hermes.emit(run, {
      event: 'approval.request',
      request_id: 'p1',
      execution_generation: 1,
      command: 'rm cu.txt',
      description: 'Xóa file',
      choices: ['once', 'always', 'deny'],
    })
    for (let i = 0; i < 200; i++) {
      const { items } = (await h.call(who.token, 'GET', `/v1/conversations/${id}/runs`)).body
      const approval = (items as Run[])[0]?.approval
      if (approval) return approval.id
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    throw new Error('Bot chưa xin phép')
  }
  const decide = async (token: string, id: string, decision = 'once') =>
    (await h.call(token, 'POST', `/v1/approvals/${id}/decide`, { decision })).status
  const pending = async (who: Someone): Promise<PendingApproval[]> =>
    (await h.call(who.token, 'GET', '/v1/approvals')).body.items

  it('mặc định phải là quản trị, dù quản trị không ở trong cuộc trò chuyện', async () => {
    const id = await askRisky(mai)
    expect(await pending(mai)).toEqual([])
    expect(await pending(owner)).toMatchObject([
      { id, detail: 'rm cu.txt', task: 'Dọn kho', agent: { name: 'Bot Kho' } },
    ])
    expect(await decide(mai.token, id)).toBe(403)
    expect(await decide(owner.token, id)).toBe(200)
    expect(await pending(owner)).toEqual([])
  })

  it('bot cho tự duyệt: người ngoài và khóa API vẫn không duyệt được', async () => {
    await update({ approver: 'requester' })
    const id = await askRisky(mai)
    const tuan = await h.createUser('member')
    const botKey = await issueApiKey(h.services.db, {
      userId: mai.user.id,
      name: 'Khóa của bot',
      permissions: ['chat.write'],
    })
    expect(await pending(owner)).toEqual([])
    expect(await decide(tuan.token, id)).toBe(404)
    expect(await decide(botKey.token, id)).toBe(403)
  })
})

it('được duyệt đọc thêm dòng ngay lúc bot đang trả lời thì việc vẫn được giao lại', async () => {
  const room = await open(mai)
  await h.call(mai.token, 'POST', `/v1/conversations/${room.id}/messages`, { text: 'Liệt kê hết' })
  await jobs.drain()
  const first = await hermes.waitForRun(0)
  const { db } = h.services
  const [run] = await db.select().from(agentRuns).where(eq(agentRuns.agentId, bot.id))
  const [request] = await db
    .insert(approvals)
    .values({
      runId: run?.id ?? '',
      kind: 'rows',
      externalId: 'simple-rows',
      context: {},
      title: 'Đọc thêm',
      choices: ['once', 'deny'],
    })
    .returning()
  const url = `/v1/approvals/${request?.id}/decide`
  expect((await h.call(mai.token, 'POST', url, { decision: 'once' })).status).toBe(403)
  expect((await h.call(owner.token, 'POST', url, { decision: 'once' })).status).toBe(200)
  hermes.finish(first, 'completed', { output: 'Đang chờ duyệt' })
  for (let i = 0; i < 100; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    await jobs.drain()
    const [now] = await db.select().from(agentRuns).where(eq(agentRuns.agentId, bot.id))
    if (now?.attempt === 2) break
  }
  const again = await hermes.waitForRun(1)
  expect(again.input).toContain('approved reading more rows')
  expect(again.input).toContain('Liệt kê hết')
  hermes.finish(again, 'completed', { output: 'Đây là tất cả' })
})
