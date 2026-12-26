import type { Field, Message, Table } from '@simple/contracts'
import { agentRuns, conversations, dataAutomations, messages, outbox } from '@simple/db'
import { desc, eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createJobs, type Jobs } from '../src/jobs'
import { agentsHere } from '../src/modules/chat'
import { contentOf } from '../src/modules/notifications'
import { insertWebhook, withhold } from '../src/modules/webhooks'
import { createMcpBot, type McpBot } from './bot-mcp'
import { createHarness, type Harness } from './harness'
import { createShop, type Shop } from './tables-kit'

type Someone = Awaited<ReturnType<Harness['createUser']>>
const NUMBER = 777123

let h: Harness
let jobs: Jobs
let owner: Someone
let mate: Someone
let shop: Shop
let vy: McpBot
let order: string

const orders = () => `/v1/tables/${shop.orders.id}`
const label = (body: object, table = orders()): Promise<Table> =>
  shop.ok('PATCH', `${table}/labels`, { ...body })
const price = (level: string) => label({ fields: [{ fieldId: shop.field('Giá trị').id, level }] })
const grant = (secret?: boolean) =>
  shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
    agents: [{ id: vy.bot.id, level: 'edit', ...(secret !== undefined && { secret }) }],
  })
const ask = (tool: string, args: object = {}) =>
  vy.run(tool, { tableId: shop.orders.id, format: 'names', ...args })
const csv = (table = orders()) =>
  h.app.inject({
    method: 'GET',
    url: `${table}/export?as=csv`,
    headers: { authorization: `Bearer ${owner.token}` },
  })

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mate = await h.createUser('admin')
  shop = await createShop(h, owner.token)
  await shop.ok('POST', `${orders()}/fields`, {
    name: 'Lãi',
    type: 'formula',
    formula: '{Giá trị} * 2',
  })
  const [customer] = await shop.add(shop.customers.id, [{ Tên: 'Đại Phát' }])
  const [row] = await shop.add(shop.orders.id, [
    { 'Mã đơn': 'D1', 'Giá trị': NUMBER, Khách: [customer?.id] },
  ])
  order = row?.id ?? ''
  vy = await createMcpBot(h, owner.token, 'Vy')
  await grant()
})
afterAll(async () => {
  await vy.client.close()
  await jobs.close()
  await h.close()
})
beforeEach(async () => {
  await h.services.db.delete(agentRuns).where(eq(agentRuns.agentId, vy.bot.id))
  await vy.askedBy(owner.user.id)
})
afterEach(async () => {
  await label({
    table: 'normal',
    fields: shop.orders.fields.map(({ id }) => ({ fieldId: id, level: 'normal' })),
  })
  await label({ table: 'normal' }, `/v1/tables/${shop.customers.id}`)
  await grant()
  await h.services.db.delete(dataAutomations)
})

describe('bot', () => {
  it('không đọc được cột Mật và công thức tính từ nó, trừ khi được cấp riêng', async () => {
    expect(JSON.stringify(await ask('records_query'))).toContain(String(NUMBER))
    await price('secret')
    const table = await vy.run('tables_get', { id: shop.orders.id })
    const names = table.fields.map(({ name }: Field) => name)
    expect(names).toContain('Mã đơn')
    expect(names).not.toContain('Giá trị')
    expect(names).not.toContain('Lãi')
    for (const found of [
      await ask('records_query'),
      await ask('records_query', { search: String(NUMBER) }),
      await ask('records_get', { id: order }),
    ]) {
      expect(JSON.stringify(found)).not.toMatch(/777123|1554246/)
    }
    expect(
      await ask('records_update', { records: [{ id: order, fields: { 'Giá trị': 1 } }] }),
    ).toHaveProperty('error')
    await grant(true)
    expect(JSON.stringify(await ask('records_query'))).toContain(String(NUMBER))
    // Lưu lại mà không nhắc tới quyền này, như app cũ, thì coi như không cấp.
    await grant()
    expect(JSON.stringify(await ask('records_query'))).not.toContain(String(NUMBER))
  })

  it('cột Nội bộ thì bot vẫn đọc được', async () => {
    await price('internal')
    expect(JSON.stringify(await ask('records_query'))).toContain(String(NUMBER))
  })

  it('không thấy bảng Mật, kể cả tên dòng qua cột liên kết, và không được gọi vào bình luận', async () => {
    const customers = `/v1/tables/${shop.customers.id}`
    await label({ table: 'secret' }, customers)
    const bases = JSON.stringify(await vy.run('bases_list'))
    expect(bases).toContain('Đơn hàng')
    expect(bases).not.toContain('Khách hàng')
    expect(JSON.stringify(await ask('records_query'))).not.toContain('Đại Phát')
    expect(await vy.run('records_query', { tableId: shop.customers.id })).toHaveProperty('error')
    const [row] = (await shop.query(shop.customers.id)).items
    const room = await shop.ok('POST', `${customers}/records/${row?.id}/comments/open`)
    const agentsIn = async () =>
      (await h.services.db.transaction((tx) => agentsHere(tx, room.id))).map(({ name }) => name)
    expect(await agentsIn()).toEqual([])
    await grant(true)
    expect(await agentsIn()).toEqual(['Vy'])
    // Người thì vẫn xem như thường.
    expect((await shop.query(shop.customers.id)).items).toHaveLength(1)
  })

  it('khóa API dùng qua MCP cũng như bot, dùng qua REST thì như người', async () => {
    await price('secret')
    const call = await h.call(
      owner.token,
      'POST',
      '/mcp',
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'records_query', arguments: { tableId: shop.orders.id } },
      },
      { accept: 'application/json, text/event-stream' },
    )
    const [content] = call.body.result.content
    expect(content.text).toContain('D1')
    expect(content.text).not.toContain(String(NUMBER))
    expect(JSON.stringify(await shop.query(shop.orders.id))).toContain(String(NUMBER))
  })

  it('không có công cụ nào để bot gỡ nhãn', async () => {
    const names = (await vy.client.listTools()).tools.map(({ name }) => name).join()
    expect(names).not.toMatch(/label/i)
  })
})

describe('ra ngoài', () => {
  it('file xuất bỏ cột Mật, bảng Mật thì không xuất được, kể cả chủ sở hữu', async () => {
    expect((await csv()).body).toMatch(/777123[\s\S]*1554246/)
    await price('secret')
    const file = await csv()
    expect(file.statusCode).toBe(200)
    expect(file.body).toContain('D1')
    expect(file.body).not.toMatch(/777123|1554246|Giá trị/)
    await label({ table: 'secret' }, `/v1/tables/${shop.customers.id}`)
    expect((await csv()).body).not.toContain('Đại Phát')
    await label({ table: 'secret' })
    expect((await csv()).statusCode).toBe(403)
  })

  it('tự động hóa: webhook bỏ cột có nhãn, tin nhắn chỉ che cột Mật', async () => {
    const room = await shop.ok('POST', '/v1/conversations', { title: 'Kho', kind: 'channel' })
    const { id } = await shop.ok('POST', `${orders()}/automations`, {
      name: 'Báo',
      trigger: { type: 'created' },
      actions: [{ type: 'message', conversationId: room.id, text: '{Mã đơn}: {Giá trị}, {Lãi}' }],
    })
    const [saved] = await h.services.db
      .select()
      .from(dataAutomations)
      .where(eq(dataAutomations.id, id))
    const hook = await h.services.db.transaction((tx) =>
      insertWebhook(tx, {
        name: 'Ngoài',
        url: 'https://example.test/x',
        events: [],
        secret: h.services.secrets.seal('whsec_dGh1'),
        createdBy: owner.user.id,
      }),
    )
    await h.services.db
      .update(dataAutomations)
      .set({
        actions: [...((saved?.actions ?? []) as object[]), { type: 'webhook', webhookId: hook.id }],
      })
      .where(eq(dataAutomations.id, id))
    const fire = async () => {
      await shop.add(shop.orders.id, [{ 'Mã đơn': 'W1', 'Giá trị': NUMBER }])
      await jobs.drain()
      const [event] = await h.services.db
        .select()
        .from(outbox)
        .where(eq(outbox.type, 'automation.triggered'))
        .orderBy(desc(outbox.id))
        .limit(1)
      const { items } = await shop.ok('GET', `/v1/conversations/${room.id}/messages`)
      return { sent: JSON.stringify(event?.payload), text: (items as Message[]).at(-1)?.text }
    }
    await price('internal')
    const inside = await fire()
    expect(inside.text).toContain('777.123')
    expect(inside.sent).toContain('W1')
    expect(inside.sent).not.toMatch(/777123|1554246/)
    await price('secret')
    const secret = await fire()
    expect(secret.text).toBe('W1: •••, •••')
    expect(secret.sent).not.toMatch(/777123|1554246/)
  })

  it('bình luận ở bảng có nhãn: thông báo và webhook không kèm nội dung', async () => {
    const { db } = h.services
    const target = `${orders()}/records/${order}/comments`
    const { id: conversationId } = await shop.ok('POST', `${target}/open`)
    await h.call(mate.token, 'POST', `${target}/open`)
    const message = await shop.ok('POST', `/v1/conversations/${conversationId}/messages`, {
      text: 'Giá vốn là 777123',
    })
    const [room] = await db.select().from(conversations).where(eq(conversations.id, conversationId))
    const [stored] = await db.select().from(messages).where(eq(messages.id, message.id))
    expect(stored?.text).toContain('777123')
    const event = async () => {
      const [row] = await db
        .select()
        .from(outbox)
        .where(eq(outbox.type, 'message.created'))
        .orderBy(desc(outbox.id))
        .limit(1)
      if (!row) throw new Error('Không có sự kiện')
      return withhold(db, row)
    }
    const push = () =>
      contentOf(h.services, { userId: mate.user.id, kind: 'message', refId: message.id } as never)
    expect(JSON.stringify(await event())).toContain('777123')
    expect((await push())?.body).toContain('777123')
    await price('internal')
    expect(await event()).toMatchObject({ withheld: true, data: { id: message.id, text: '' } })
    const quiet = await push()
    expect(quiet?.body).not.toContain('777123')
    expect(quiet?.title).not.toContain(room?.title ?? 'D1')
  })
})

describe('đặt nhãn', () => {
  it('trả về nhãn của bảng và cột, từ chối đặt Mật cho cột tên', async () => {
    const table = await label({
      table: 'internal',
      fields: [{ fieldId: shop.field('Giá trị').id, level: 'secret' }],
    })
    expect(table.sensitivity).toBe('internal')
    const marked = table.fields.filter(({ sensitivity }) => sensitivity !== 'normal')
    expect(marked.map(({ name }) => name)).toEqual(['Giá trị'])
    const first = { fieldId: shop.field('Mã đơn').id, level: 'secret' }
    const refused = await h.call(owner.token, 'PATCH', `${orders()}/labels`, { fields: [first] })
    expect(refused.status).toBe(400)
  })
})
