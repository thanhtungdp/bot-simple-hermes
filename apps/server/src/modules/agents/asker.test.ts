import { agentRuns, auditLog, permissionGroupMembers, permissionGroups, users } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createMcpBot, type McpBot } from '../../../test/bot-mcp'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, DATA, type Shop } from '../../../test/tables-kit'
import { RUN_CODE, runCodeNote } from './asker'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let lan: Someone
let nam: Someone
let shop: Shop
let vy: McpBot
let sales: string

const share = (level: string, agentLevel = 'edit') =>
  shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
    groups: [{ id: sales, level }],
    agents: [{ id: vy.bot.id, level: agentLevel }],
  })
const ask = (args: object = {}) =>
  vy.run('records_query', { tableId: shop.orders.id, format: 'names', ...args })
const codes = ({ items }: { items: { fields: Record<string, unknown> }[] }) =>
  items.map(({ fields }) => fields['Mã đơn'])
const codeOf = async (run: { id: string; agentId: string }) =>
  /simple_run: "([\w-]+)"/.exec(await runCodeNote(h.services, run))?.[1] ?? ''

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  const { db } = h.services
  owner = await h.createUser('owner')
  lan = await h.createUser('member')
  nam = await h.createUser('member')
  await db.update(users).set({ name: 'Lan' }).where(eq(users.id, lan.user.id))
  shop = await createShop(h, owner.token)
  await shop.add(shop.orders.id, [
    { 'Mã đơn': 'L1', 'Phụ trách': lan.user.id },
    { 'Mã đơn': 'N1', 'Phụ trách': nam.user.id },
  ])
  const [group] = await db
    .insert(permissionGroups)
    .values({ name: `Bán ${crypto.randomUUID()}`, permissions: [...DATA] })
    .returning()
  sales = group?.id ?? ''
  await db
    .insert(permissionGroupMembers)
    .values([lan, nam].map(({ user }) => ({ groupId: sales, userId: user.id })))
  vy = await createMcpBot(h, owner.token, 'Vy')
  await share('edit')
  const field = shop.field('Phụ trách').id
  await shop.ok('PATCH', `/v1/bases/${shop.base.id}/groups/${sales}/rules`, {
    rules: [{ tableId: shop.orders.id, fieldId: field, value: null }],
  })
})
afterAll(async () => {
  await vy.client.close()
  await h.close()
})
beforeEach(async () => {
  await h.services.db.delete(agentRuns).where(eq(agentRuns.agentId, vy.bot.id))
})

it('bot chỉ thấy những dòng mà người hỏi được xem', async () => {
  await vy.askedBy(lan.user.id)
  expect(codes(await ask())).toEqual(['L1'])
  await h.services.db.delete(agentRuns).where(eq(agentRuns.agentId, vy.bot.id))
  await vy.askedBy(owner.user.id)
  expect(codes(await ask())).toEqual(['L1', 'N1'])
})

it('không ai hỏi, hoặc việc đã xong, thì bot không đọc được gì', async () => {
  expect((await vy.client.listTools()).tools.length).toBeGreaterThan(3)
  expect((await ask()).error).toContain('Tự động hóa')
  const run = await vy.askedBy(owner.user.id)
  await h.services.db
    .update(agentRuns)
    .set({ status: 'completed', finishedAt: new Date() })
    .where(eq(agentRuns.id, run.id))
  expect(await ask({ [RUN_CODE]: await codeOf(run) })).toHaveProperty('error')
})

it('hai người hỏi cùng lúc: phải có đúng mã việc, không dùng lẫn quyền của nhau', async () => {
  const [forLan, forOwner] = [await vy.askedBy(lan.user.id), await vy.askedBy(owner.user.id)]
  expect((await ask()).error).toContain(RUN_CODE)
  // Mã lượt chạy hiện ở nơi khác nên không được dùng thay mã việc.
  expect(await ask({ [RUN_CODE]: forOwner.id })).toHaveProperty('error')
  expect(codes(await ask({ [RUN_CODE]: await codeOf(forLan) }))).toEqual(['L1'])
  expect(codes(await ask({ [RUN_CODE]: await codeOf(forOwner) }))).toEqual(['L1', 'N1'])
  expect(h.lines.join('')).not.toContain(await codeOf(forOwner))
})

it('quyền là phần chung của bot và người hỏi, theo cả hai phía', async () => {
  const { tableId } = { tableId: shop.orders.id }
  const add = () => vy.run('records_create', { tableId, records: [{ 'Mã đơn': 'Thêm' }] })
  await vy.askedBy(lan.user.id)
  await share('read')
  expect((await add()).error).toContain('chỉ được xem')
  await share('edit', 'read')
  expect((await add()).error).toContain('chỉ được xem')
  await share('edit')
  const { items } = await add()
  const url = `/v1/tables/${tableId}/records/${items[0].id}`
  // Dòng bot thêm hộ là dòng của người hỏi, nên người đó còn thấy.
  expect((await h.call(lan.token, 'GET', url)).status).toBe(200)
  const history = await shop.ok('GET', `${url}/history`)
  expect(history.items[0]).toMatchObject({ actorKind: 'bot', actorName: 'Vy', askedBy: 'Lan' })
  const [entry] = await h.services.db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.actorId, vy.bot.id), eq(auditLog.operation, 'records.create')))
  expect(entry?.userId).toBe(lan.user.id)
})

it('người ngoài nhóm hay đã bị khóa tài khoản thì nhờ bot cũng không đọc được', async () => {
  const guest = await h.createUser('member')
  await vy.askedBy(guest.user.id)
  expect(await ask()).toHaveProperty('error')
  await h.services.db.delete(agentRuns).where(eq(agentRuns.agentId, vy.bot.id))
  const gone = await h.createUser('admin')
  await vy.askedBy(gone.user.id)
  expect(codes(await ask())).toContain('N1')
  await h.services.db
    .update(users)
    .set({ disabledAt: new Date() })
    .where(eq(users.id, gone.user.id))
  expect((await ask()).error).toContain('không còn dùng')
})

describe('đọc nhiều dòng', () => {
  const many = async () => {
    const table = await shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, {
      name: `Giao dịch ${crypto.randomUUID()}`,
      fields: [{ name: 'Mã', type: 'text' }],
    })
    await shop.add(
      table.id,
      Array.from({ length: 230 }, (_, i) => ({ Mã: `G${i}` })),
    )
    return table.id as string
  }
  const page = (tableId: string, args: object = {}) =>
    vy.run('records_query', { tableId, limit: 150, ...args })
  const requests = async () => (await h.call(owner.token, 'GET', '/v1/approvals')).body.items
  const finish = (id: string) =>
    h.services.db
      .update(agentRuns)
      .set({ status: 'completed', finishedAt: new Date() })
      .where(eq(agentRuns.id, id))
  const decide = (who: Someone, id: string, decision: string) =>
    h.call(who.token, 'POST', `/v1/approvals/${id}/decide`, { decision })

  it('dừng ở 200 dòng, người khác duyệt thì bot được giao lại việc và đọc hết', async () => {
    const tableId = await many()
    const run = await vy.askedBy(lan.user.id)
    const first = await page(tableId)
    expect(first.items).toHaveLength(150)
    expect((await page(tableId, { cursor: first.nextCursor })).items).toHaveLength(50)
    expect((await page(tableId)).error).toContain('duyệt')
    await page(tableId)
    const [request, ...rest] = await requests()
    expect(rest).toEqual([])
    expect(request).toMatchObject({ kind: 'rows', requestedBy: 'Lan' })
    expect((await vy.run('records_summarize', { tableId, measures: [] })).total.count).toBe(230)

    await finish(run.id)
    expect(await requests()).toHaveLength(1)
    expect((await decide(owner, request.id, 'once')).body.status).toBe('queued')
    expect(await requests()).toEqual([])
    await h.services.db.update(agentRuns).set({ status: 'running' }).where(eq(agentRuns.id, run.id))
    for (let i = 0; i < 2; i++) expect((await page(tableId)).items).toHaveLength(150)
  })

  it('người hỏi không tự duyệt, bị từ chối thì thôi', async () => {
    const { db } = h.services
    const [boss] = await db
      .insert(permissionGroups)
      .values({ name: crypto.randomUUID(), permissions: ['approvals.decide'] })
      .returning()
    await db.insert(permissionGroupMembers).values({ groupId: boss?.id ?? '', userId: lan.user.id })
    const tableId = await many()
    await vy.askedBy(lan.user.id)
    for (let i = 0; i < 3; i++) await page(tableId)
    const [request] = await requests()
    expect((await decide(lan, request.id, 'once')).status).toBe(403)
    expect((await decide(owner, request.id, 'deny')).status).toBe(200)
    expect((await page(tableId)).error).toContain('từ chối')
    expect(await requests()).toEqual([])
  })

  it('gọi cùng lúc cũng không vượt mức, người có quyền xuất thì không bị giới hạn', async () => {
    const tableId = await many()
    await vy.askedBy(lan.user.id)
    const pages = await Promise.all([1, 2, 3, 4].map(() => page(tableId)))
    const read = pages.reduce((sum, { items }) => sum + (items?.length ?? 0), 0)
    expect(read).toBe(200)
    await h.services.db.delete(agentRuns).where(eq(agentRuns.agentId, vy.bot.id))
    await vy.askedBy(owner.user.id)
    for (let i = 0; i < 3; i++) expect((await page(tableId)).items).toHaveLength(150)
  })
})
