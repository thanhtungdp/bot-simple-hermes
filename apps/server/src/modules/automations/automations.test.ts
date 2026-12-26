import type { Agent, Automation, Field, Message } from '@simple/contracts'
import { agentRuns, dataAutomationRuns, dataAutomations, webhookDeliveries } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createShop, type Shop } from '../../../test/tables-kit'
import { createJobs, type Jobs } from '../../jobs'
import { MAX_RUNS_PER_HOUR, queueDatedAutomations } from './queue'
import { localDay, nextRun, targetDay } from './schedule'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let owner: Someone
let member: Someone
let shop: Shop
let bot: Agent
let channel: string
let path: string

const create = (body: object): Promise<Automation> => shop.ok('POST', path, { ...body })
const texts = async (): Promise<Message[]> =>
  (await shop.ok('GET', `/v1/conversations/${channel}/messages`)).items
const last = async () => (await texts()).at(-1)
const say = (text: string) => ({ type: 'message', conversationId: channel, text })
const edit = (id: string, fields: object) =>
  shop.ok('PATCH', `/v1/tables/${shop.orders.id}/records`, { records: [{ id, fields }] })
const runs = async (id: string) => (await shop.ok('GET', `/v1/automations/${id}/runs`)).items
const choice = (field: Field, name: string) => field.choices.find((item) => item.name === name)?.id
/** Mỗi bài tự dọn, để tự động hóa của bài này không chạy trong bài khác. */
const clear = () => h.services.db.delete(dataAutomations)

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  await h.services.db.delete(agentRuns)
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  member = await h.createUser('member')
  shop = await createShop(h, owner.token)
  path = `/v1/tables/${shop.orders.id}/automations`
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: hermes.url,
    login: { method: 'key', key: MOCK_KEY },
  })
  bot = await shop.ok('POST', '/v1/agents', {
    serverId: body.server.id,
    color: '#FF9A4D',
    shape: 'round',
    name: 'Bot Kho',
  })
  channel = (await shop.ok('POST', '/v1/conversations', { title: 'Kho', kind: 'channel' })).id
  await jobs.drain()
})
afterAll(async () => {
  await clear()
  await jobs.close()
  hermes.close()
  await h.close()
})

describe('chạy theo thay đổi', () => {
  it('dòng mới thì nhắn vào nhóm, nhiều dòng gộp một tin, và không chạy lại', async () => {
    const made = await create({
      name: 'Báo đơn mới',
      trigger: { type: 'created' },
      actions: [say('Đơn {mã đơn}: {Giá trị}, giao {Hạn giao} {Không có}@{Phụ trách}')],
    })
    await shop.add(shop.orders.id, [
      { 'Mã đơn': 'A1', 'Giá trị': 1_500_000, 'Hạn giao': '2026-12-31' },
    ])
    await jobs.drain()
    expect(await last()).toMatchObject({
      text: 'Đơn A1: 1.500.000 đ, giao 31/12/2026 {Không có}',
      sender: { kind: 'webhook', name: 'Báo đơn mới' },
    })
    await shop.add(
      shop.orders.id,
      Array.from({ length: 25 }, (_, i) => ({ 'Mã đơn': `B${i}` })),
    )
    await jobs.drain()
    const lines = (await last())?.text.split('\n') ?? []
    expect(lines).toHaveLength(11)
    expect(lines.at(-1)).toBe('… và 15 dòng nữa')
    const before = (await texts()).length
    await jobs.drain()
    expect((await texts()).length).toBe(before)
    expect(await runs(made.id)).toMatchObject([
      { status: 'done', count: 25 },
      { status: 'done', count: 1 },
    ])
    await clear()
  })

  it('chỉ chạy khi đúng cột đổi và dòng khớp bộ lọc', async () => {
    const status = shop.field('Trạng thái')
    const made = await create({
      name: 'Đã giao',
      trigger: { type: 'updated', field: 'Trạng thái' },
      filter: {
        match: 'all',
        conditions: [{ field: 'Trạng thái', op: 'is', value: choice(status, 'Đã giao') }],
      },
      actions: [say('{Mã đơn} đã giao')],
    })
    expect(made.trigger).toEqual({ type: 'updated', field: status.id })
    const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'C1' }])
    const id = row?.id ?? ''
    const before = (await texts()).length
    await edit(id, { 'Trạng thái': 'Đang giao' })
    await edit(id, { 'Giá trị': 5 })
    await jobs.drain()
    expect((await texts()).length).toBe(before)
    await edit(id, { 'Trạng thái': 'Đã giao' })
    await jobs.drain()
    expect((await last())?.text).toBe('C1 đã giao')
    await edit(id, { 'Số lượng': 9 })
    await jobs.drain()
    expect((await texts()).length).toBe(before + 1)
    await clear()
  })

  it('nhập từ file không kích hoạt, và quá nhiều lượt thì dừng', async () => {
    const made = await create({
      name: 'Mới',
      trigger: { type: 'created' },
      actions: [say('{Mã đơn}')],
    })
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/import`, { records: [{ 'Mã đơn': 'N1' }] })
    await jobs.drain()
    expect(await runs(made.id)).toEqual([])
    await h.services.db.insert(dataAutomationRuns).values(
      Array.from({ length: MAX_RUNS_PER_HOUR }, (_, i) => ({
        automationId: made.id,
        cause: `x${i}`,
        status: 'done' as const,
      })),
    )
    for (const name of ['Q1', 'Q2']) await shop.add(shop.orders.id, [{ 'Mã đơn': name }])
    await jobs.drain()
    const [newest, next] = await runs(made.id)
    expect(newest).toMatchObject({ status: 'skipped', error: expect.stringContaining('một giờ') })
    expect(next.status).toBe('done')
    await clear()
  })
})

describe('giao việc cho bot và gọi webhook', () => {
  it('bot phải xem được bộ dữ liệu, rồi nhận việc trong bình luận của dòng', async () => {
    const body = {
      name: 'Giao bot',
      trigger: { type: 'created' },
      actions: [{ type: 'bot', agentId: bot.id, text: 'Kiểm tra tồn kho cho {Mã đơn}' }],
    }
    expect((await h.call(owner.token, 'POST', path, body)).status).toBe(400)
    const share = (agents: object[]) =>
      shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, { groups: [], agents })
    await share([{ id: bot.id, level: 'edit' }])
    const made = await create(body)
    const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': '@Bot Kho D1' }])
    await jobs.drain()
    const url = `/v1/tables/${shop.orders.id}/records/${row?.id}/comments`
    const { items } = await shop.ok('GET', url)
    expect(items[0]).toMatchObject({
      text: '@Bot Kho Kiểm tra tồn kho cho Bot Kho D1',
      sender: { kind: 'user', id: owner.user.id },
      mentions: [{ id: bot.id }],
    })
    // Thu quyền của bot thì lượt sau báo lỗi rõ, không im lặng.
    await share([])
    await shop.add(shop.orders.id, [{ 'Mã đơn': 'D2' }])
    await jobs.drain()
    expect((await runs(made.id))[0]).toMatchObject({ status: 'failed', error: /không còn xem/ })
    await clear()
  })

  it('webhook nhận dòng, chỉ quản trị đặt được, và địa chỉ được che với người khác', async () => {
    const url = 'https://example.test/hook?key=bimat'
    const body = {
      name: 'Kế toán',
      trigger: { type: 'created' },
      actions: [{ type: 'webhook', url }],
    }
    // Khóa API không đặt được, để bot cầm khóa không tự gửi dữ liệu ra ngoài.
    expect((await h.call(owner.token, 'POST', path, body)).status).toBe(403)
    const headers = { cookie: await h.signIn('owner'), origin: h.services.config.PUBLIC_URL }
    const { status, body: made } = await h.call(undefined, 'POST', path, body, headers)
    expect(status).toBe(200)
    expect(made.actions).toEqual([{ type: 'webhook', url }])
    const [stored] = await h.services.db
      .select()
      .from(dataAutomations)
      .where(eq(dataAutomations.id, made.id))
    expect(JSON.stringify(stored?.actions)).not.toContain('bimat')
    const actions = (stored?.actions ?? []) as { webhookId: string }[]
    const webhookId = actions[0]?.webhookId ?? ''
    await shop.add(shop.orders.id, [{ 'Mã đơn': 'E1' }])
    await jobs.drain()
    const sent = await h.services.db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.webhookId, webhookId))
    expect(sent).toMatchObject([{ eventType: 'automation.triggered' }])

    const builder = await h.createUser('admin', ['data.read', 'data.write', 'data.build'])
    const { items } = (await h.call(builder.token, 'GET', path)).body
    expect(items[0].actions).toEqual([{ type: 'webhook', url: 'https://example.test/…' }])
    const change = { name: 'Kế toán 1', actions: items[0].actions }
    expect(
      (await h.call(builder.token, 'PATCH', `/v1/automations/${made.id}`, change)).status,
    ).toBe(200)
    const renamed = await shop.ok('PATCH', `/v1/automations/${made.id}`, { name: 'Kế toán 2' })
    expect(renamed.actions).toEqual([{ type: 'webhook', url }])
    await shop.ok('DELETE', `/v1/automations/${made.id}`)
    const hooks = (await shop.ok('GET', '/v1/webhooks')).items ?? []
    expect(hooks.some(({ id }: { id: string }) => id === webhookId)).toBe(false)
  })
})

describe('chạy theo ngày', () => {
  it('tính đúng giờ Việt Nam', () => {
    const trigger = { type: 'date', field: 'x', days: -3, hour: 8 } as const
    expect(nextRun(trigger, new Date('2026-12-26T00:59:00Z'))?.toISOString()).toBe(
      '2026-12-26T01:00:00.000Z',
    )
    expect(nextRun(trigger, new Date('2026-12-26T01:00:00Z'))?.toISOString()).toBe(
      '2026-12-27T01:00:00.000Z',
    )
    expect(localDay(new Date('2026-12-26T18:00:00Z'))).toBe('2026-12-27')
    expect(targetDay('2026-12-30', -3)).toBe('2027-01-02')
  })

  it('trước hạn ba ngày thì nhắc, mỗi ngày một lần', async () => {
    const made = await create({
      name: 'Sắp tới hạn',
      trigger: { type: 'date', field: 'Hạn giao', days: -3, hour: 8 },
      actions: [say('{Mã đơn} sắp tới hạn')],
    })
    const now = new Date()
    const due = targetDay(localDay(now), -3)
    await shop.add(shop.orders.id, [
      { 'Mã đơn': 'F1', 'Hạn giao': due },
      { 'Mã đơn': 'F2', 'Hạn giao': localDay(now) },
    ])
    for (let i = 0; i < 2; i++) {
      await h.services.db.update(dataAutomations).set({ nextAt: now })
      await queueDatedAutomations(h.services.db, now)
      await jobs.drain()
    }
    expect((await last())?.text).toBe('F1 sắp tới hạn')
    expect(await runs(made.id)).toHaveLength(1)
    await clear()
  })
})

describe('quyền và lỗi', () => {
  it('chỉ người dựng bảng làm được, cột và nơi nhắn sai thì báo ngay', async () => {
    const body = { name: 'X', trigger: { type: 'created' }, actions: [say('a')] }
    expect((await h.call(member.token, 'GET', path)).status).toBe(403)
    expect((await h.call(member.token, 'POST', path, body)).status).toBe(403)
    const bad = async (more: object) =>
      (await h.call(owner.token, 'POST', path, { ...body, ...more })).status
    expect(await bad({ trigger: { type: 'updated', field: 'Sai' } })).toBe(400)
    expect(await bad({ trigger: { type: 'date', field: 'Mã đơn', days: 0, hour: 8 } })).toBe(400)
    const other = { ...say('a'), conversationId: crypto.randomUUID() }
    expect(await bad({ actions: [other] })).toBe(404)
    expect(
      await bad({ filter: { conditions: [{ field: 'Giá trị', op: 'contains', value: 'a' }] } }),
    ).toBe(400)
  })

  it('tắt thì không chạy, chạy thử vẫn chạy với dòng mới nhất', async () => {
    const made = await create({
      name: 'Tắt',
      trigger: { type: 'created' },
      actions: [say('thử {Mã đơn}')],
    })
    await shop.ok('PATCH', `/v1/automations/${made.id}`, { enabled: false })
    await shop.add(shop.orders.id, [{ 'Mã đơn': 'G1' }])
    await jobs.drain()
    expect(await runs(made.id)).toEqual([])
    await shop.ok('POST', `/v1/automations/${made.id}/test`)
    await jobs.drain()
    expect((await last())?.text).toBe('thử G1')
    const { items } = await shop.ok('GET', path)
    expect(items[0]).toMatchObject({ enabled: false, lastRun: { test: true, status: 'done' } })
    await clear()
  })
})
