import type { Conversation, Message, Run } from '@simple/contracts'
import { agentRuns, agentServers } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'

let h: Harness
let hermes: MockHermes
let token: string
let conversation: Conversation
let jobs: Jobs

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

beforeEach(async () => {
  // Lượt còn dở của bài trước trỏ tới máy chủ đã tắt, để lại thì Worker cứ thử nối.
  await h.services.db.delete(agentRuns)
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  token = (await h.createUser()).token
  const { body } = await connect()
  const agent = await h.call(token, 'POST', '/v1/agents', {
    serverId: body.server.id,
    name: 'Báo Giá',
    color: '#FF9A4D',
    shape: 'round',
  })
  conversation = (await h.call(token, 'POST', `/v1/agents/${agent.body.id}/conversation`)).body
  return async () => {
    await jobs.close()
    hermes.close()
  }
})

const connect = (key = MOCK_KEY, maxConcurrentRuns = 10) =>
  h.call(token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ chính',
    baseUrl: hermes.url,
    login: { method: 'key', key },
    maxConcurrentRuns,
  })

const base = () => `/v1/conversations/${conversation.id}`
const ask = async (text: string) => {
  await h.call(token, 'POST', `${base()}/messages`, { text })
  await jobs.drain()
}
const runs = async (): Promise<Run[]> => (await h.call(token, 'GET', `${base()}/runs`)).body.items
const texts = async () =>
  (await h.call(token, 'GET', `${base()}/messages`)).body.items.map((m: Message) => m.text)

async function until<T>(read: () => Promise<T>, check: (value: T) => boolean): Promise<T> {
  let value = await read()
  for (let i = 0; i < 200 && !check(value); i++) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    value = await read()
  }
  expect(value).toSatisfy(check)
  return value
}
const untilStatus = (status: string, index = 0) =>
  until(runs, (items) => items[index]?.status === status).then((items) => items[index] as Run)

describe('giao việc cho bot', () => {
  it('chạy từ tin nhắn tới câu trả lời, có các bước', async () => {
    await ask('Làm báo giá')
    const run = await hermes.waitForRun(0)
    expect(run).toMatchObject({ input: 'Làm báo giá', sessionId: `simple-${conversation.id}` })
    hermes.emit(run, { event: 'tool.started', tool: 'terminal', preview: 'ls', tool_call_id: 'c1' })
    hermes.emit(run, { event: 'tool.completed', tool: 'terminal', tool_call_id: 'c1' })
    hermes.emit(run, { event: 'message.delta', delta: 'Xong rồi' })
    hermes.finish(run, 'completed', { output: 'Xong rồi anh' })
    const done = await untilStatus('completed')
    expect(done.steps).toMatchObject([{ label: 'terminal', detail: 'ls', status: 'done' }])
    expect(await texts()).toEqual(['Làm báo giá', 'Xong rồi anh'])
  })

  it('mở lại vẫn là cuộc trò chuyện cũ', async () => {
    const again = await h.call(token, 'POST', `/v1/agents/${conversation.agent?.id}/conversation`)
    expect(again.body.id).toBe(conversation.id)
  })

  it('đứt luồng giữa chừng thì nối tiếp, không trùng bước', async () => {
    hermes.state.dropStreams = 2
    await ask('Việc dài')
    const run = await hermes.waitForRun(0)
    for (const id of ['a', 'b', 'c']) {
      hermes.emit(run, { event: 'tool.started', tool: id, tool_call_id: id })
    }
    hermes.finish(run, 'completed', { output: 'ok' })
    const done = await untilStatus('completed')
    expect(done.steps.map((s) => s.label)).toEqual(['a', 'b', 'c'])
  })

  it('tin thứ hai chờ tin đầu xong', async () => {
    await ask('Một')
    const first = await hermes.waitForRun(0)
    await ask('Hai')
    expect((await runs()).map((r) => r.status)).toEqual(['running', 'queued'])
    hermes.finish(first, 'completed', { output: 'xong một' })
    const second = await hermes.waitForRun(1)
    expect(second.input).toBe('Hai')
    hermes.finish(second, 'completed', { output: 'xong hai' })
    await untilStatus('completed', 1)
  })

  it('không vượt giới hạn số lượt của máy chủ', async () => {
    await h.services.db.update(agentServers).set({ maxConcurrentRuns: 1 })
    await ask('Người thứ nhất')
    await hermes.waitForRun(0)
    const other = await h.createUser()
    const opened = await h.call(
      other.token,
      'POST',
      `/v1/agents/${conversation.agent?.id}/conversation`,
    )
    await h.call(other.token, 'POST', `/v1/conversations/${opened.body.id}/messages`, {
      text: 'Người thứ hai',
    })
    await jobs.drain()
    const list = await h.call(other.token, 'GET', `/v1/conversations/${opened.body.id}/runs`)
    expect(list.body.items[0].status).toBe('queued')
    expect(hermes.runs.size).toBe(1)
  })

  it('duyệt thì bot chạy tiếp, chọn ngoài danh sách bị từ chối', async () => {
    await ask('Xóa file cũ')
    const run = await hermes.waitForRun(0)
    hermes.emit(run, {
      event: 'approval.request',
      request_id: 'p1',
      execution_generation: 3,
      command: 'rm cu.txt',
      description: 'Xóa file',
      choices: ['once', 'deny'],
    })
    const { approval } = await untilStatus('waiting')
    expect(approval).toMatchObject({ title: 'Xóa file', detail: 'rm cu.txt' })
    const decide = (decision: string) =>
      h.call(token, 'POST', `/v1/approvals/${approval?.id}/decide`, { decision })
    expect((await decide('always')).status).toBe(400)
    const decided = await decide('once')
    jobs.onLive(JSON.stringify({ type: 'control', runId: decided.body.id }))
    await untilStatus('running')
    expect(run.answers).toEqual([
      { action: 'approval', request_id: 'p1', execution_generation: 3, choice: 'once' },
    ])
    expect((await decide('deny')).status).toBe(409)
  })

  it('thấy việc đang chờ duyệt mà chưa mở cuộc trò chuyện, người khác thì không', async () => {
    await ask('xoá')
    const active = async (who: string) => (await h.call(who, 'GET', '/v1/runs/active')).body.items
    expect((await active(token)).map((run: Run) => run.title)).toEqual(['xoá'])
    expect(await active((await h.createUser()).token)).toEqual([])
  })

  it('dừng rồi chạy lại', async () => {
    await ask('Việc lâu')
    await hermes.waitForRun(0)
    const running = await untilStatus('running')
    await until(
      () => h.services.db.select().from(agentRuns).where(eq(agentRuns.id, running.id)),
      ([row]) => Boolean(row?.externalId),
    )
    await h.call(token, 'POST', `/v1/runs/${running.id}/stop`)
    jobs.onLive(JSON.stringify({ type: 'control', runId: running.id }))
    await untilStatus('stopped')

    await h.call(token, 'POST', `/v1/runs/${running.id}/retry`)
    await jobs.drain()
    const again = await hermes.waitForRun(1)
    hermes.finish(again, 'completed', { output: 'lần này xong' })
    await untilStatus('completed')
  })

  it('không ai bấm dừng mà bot bị ngắt thì báo lỗi', async () => {
    await ask('Đang làm')
    hermes.finish(await hermes.waitForRun(0), 'cancelled')
    expect((await untilStatus('failed')).error).toMatch(/bị ngắt giữa chừng/)
  })

  it('Worker tắt giữa chừng thì Worker khác nhận tiếp đúng lượt đó', async () => {
    await ask('Việc quan trọng')
    const run = await hermes.waitForRun(0)
    hermes.emit(run, { event: 'tool.started', tool: 'web', tool_call_id: 'x' })
    await until(runs, ([item]) => item?.steps.length === 1)
    await jobs.close()

    jobs = createJobs(h.services, h.log)
    await jobs.drain()
    hermes.finish(run, 'completed', { output: 'vẫn xong' })
    const done = await untilStatus('completed')
    expect(done.steps).toHaveLength(1)
    expect(hermes.runs.size).toBe(1)
    expect(await texts()).toEqual(['Việc quan trọng', 'vẫn xong'])
  })

  it('Hermes báo bận thì xếp hàng chờ, không báo lỗi', async () => {
    hermes.state.busy = true
    await ask('Lúc đông')
    const [run] = await until(runs, ([item]) => item?.status === 'queued')
    hermes.state.busy = false
    await h.services.db
      .update(agentRuns)
      .set({ leaseUntil: new Date(0) })
      .where(eq(agentRuns.id, run?.id ?? ''))
    await jobs.drain()
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'ok' })
    await untilStatus('completed')
  })

  it('bot lỗi thì hiện lý do', async () => {
    await ask('Việc lỗi')
    hermes.finish(await hermes.waitForRun(0), 'failed', { error: 'Hết hạn mức mô hình' })
    expect((await untilStatus('failed')).error).toBe('Hết hạn mức mô hình')
  })
})

describe('nối máy chủ', () => {
  it('sai khóa thì báo ngay, khóa đúng được mã hóa khi lưu', async () => {
    expect((await connect('sai')).body.error.message).toMatch(/từ chối khóa/)
    const rows = await h.services.db.select().from(agentServers)
    expect(JSON.stringify(rows)).not.toContain(MOCK_KEY)
    expect(JSON.stringify((await h.call(token, 'GET', '/v1/agent-servers')).body)).not.toMatch(
      /credential|login/,
    )
  })
})
