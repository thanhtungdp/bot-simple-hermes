import type { AddressInfo } from 'node:net'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { agentServers, agents, permissionGroups } from '@simple/db'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, DATA, type Shop } from '../../../test/tables-kit'
import { storeName } from './columns'
import { createTuner } from './tuner'

let h: Harness
let token: string
let shop: Shop
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  await shop.add(shop.orders.id, [
    { 'Mã đơn': 'A', 'Giá trị': 5, 'Trạng thái': 'Mới' },
    { 'Mã đơn': 'B', 'Giá trị': 7, 'Trạng thái': 'Đã giao' },
    { 'Mã đơn': 'không số' },
  ])
})
afterAll(() => h.close())

const fieldUrl = (name: string) => `/v1/fields/${shop.field(name).id}`

describe('khung bảng', () => {
  it('cột trùng tên, cột đầu sai loại đều bị từ chối', async () => {
    const add = (body: Record<string, unknown>) =>
      h.call(token, 'POST', `/v1/tables/${shop.orders.id}/fields`, body)
    expect((await add({ name: 'mã đơn', type: 'text' })).status).toBe(409)
    const table = await h.call(token, 'POST', `/v1/bases/${shop.base.id}/tables`, {
      name: 'Sai',
      fields: [{ name: 'Xong', type: 'check' }],
    })
    expect(table.status).toBe(400)
    expect((await h.call(token, 'DELETE', fieldUrl('Mã đơn'))).status).toBe(400)
  })

  it('đổi kiểu cột: hỏi trước khi mất dữ liệu, chữ thành lựa chọn', async () => {
    const extra = await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
      name: 'Vùng',
      type: 'text',
    })
    const rows = (await shop.query(shop.orders.id)).items
    const zones = ['Bắc', '12', 'Bắc']
    await shop.ok('PATCH', `/v1/tables/${shop.orders.id}/records`, {
      records: rows.map(({ id }, i) => ({ id, fields: { Vùng: zones[i] } })),
    })
    const url = `/v1/fields/${extra.id}`
    const refused = await h.call(token, 'PATCH', url, { type: 'number' })
    expect(refused.status).toBe(409)
    expect(refused.body.error.message).toContain('2 ô')
    const select = await shop.ok('PATCH', url, { type: 'select' })
    expect(select.choices.map((c: { name: string }) => c.name)).toEqual(['Bắc', '12'])
    await shop.ok('PATCH', url, { type: 'number', acceptLoss: true })
    const values = (await shop.query(shop.orders.id)).items.map(({ fields }) => fields.Vùng)
    expect(values).toEqual([undefined, 12, undefined])
    await shop.ok('DELETE', url)
    expect((await shop.query(shop.orders.id, { search: '12' })).items).toHaveLength(0)
    await shop.ok('POST', `${url}/restore`)
    expect((await shop.query(shop.orders.id, { search: '12' })).items).toHaveLength(1)
    await shop.ok('DELETE', url)
  })

  it('bỏ một lựa chọn thì ô đang dùng thành trống', async () => {
    const field = shop.field('Trạng thái')
    const kept = field.choices.filter(({ name }) => name !== 'Mới')
    await shop.ok('PATCH', fieldUrl('Trạng thái'), { choices: kept })
    const empty = { conditions: [{ field: 'Trạng thái', op: 'empty' }] }
    expect(await shop.names({ filter: empty })).toEqual(['A', 'không số'])
  })

  it('cách xem lưu theo mã cột nên đổi tên cột vẫn chạy, bảng lớn có chỉ mục riêng', async () => {
    const view = await shop.ok('POST', `/v1/tables/${shop.orders.id}/views`, {
      name: 'Lớn trước',
      config: {
        filter: { match: 'all', conditions: [{ field: 'Trạng thái', op: 'is', value: 'Đã giao' }] },
        sorts: [{ field: 'Giá trị', desc: true }],
      },
    })
    await shop.ok('PATCH', fieldUrl('Giá trị'), { name: 'Tổng tiền' })
    expect(await shop.names({ viewId: view.id })).toEqual(['B'])
    await createTuner(h.services, h.log, 0)()
    const { rows } = await h.services.db.execute(sql`
      select indexdef from pg_indexes where schemaname = 'data' and indexname like 'auto_%'
        and tablename = ${storeName(shop.orders.id)}`)
    expect(rows).toHaveLength(1)
    expect(JSON.stringify(rows)).toContain('DESC NULLS LAST')
    await shop.ok('DELETE', `/v1/views/${view.id}`)
    await createTuner(h.services, h.log, 0)()
    const after = await h.services.db.execute(sql`
      select 1 from pg_indexes where schemaname = 'data' and indexname like 'auto_%'
        and tablename = ${storeName(shop.orders.id)}`)
    expect(after.rows).toHaveLength(0)
  })

  it('đặt, đổi và bỏ icon của bộ dữ liệu và bảng', async () => {
    const look = { icon: 'cart', color: 'blue' }
    const base = await shop.ok('PATCH', `/v1/bases/${shop.base.id}`, { look })
    expect(base).toMatchObject({ name: shop.base.name, look })
    const url = `/v1/tables/${shop.orders.id}`
    expect(await shop.ok('PATCH', url, { look })).toMatchObject({ look })
    const listed = (await shop.ok('GET', '/v1/bases')).items.find(
      ({ id }: { id: string }) => id === shop.base.id,
    )
    expect(listed.tables.find(({ id }: { id: string }) => id === shop.orders.id).look).toEqual(look)
    expect((await shop.ok('PATCH', url, { look: null })).look).toBeNull()
    const wrong = await h.call(token, 'PATCH', url, { look: { icon: 'la', color: 'blue' } })
    expect(wrong.status).toBe(400)
  })

  it('xóa và khôi phục bảng, quá 30 ngày thì mất hẳn', async () => {
    const table = await shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, { name: 'Tạm' })
    await shop.ok('DELETE', `/v1/tables/${table.id}`)
    expect((await h.call(token, 'GET', `/v1/tables/${table.id}`)).status).toBe(404)
    await shop.ok('POST', `/v1/tables/${table.id}/restore`)
    await shop.ok('DELETE', `/v1/tables/${table.id}`)
    await h.jobs.emptyTrash()
    const exists = async () =>
      (await h.services.db.execute(sql`select to_regclass(${`data.${storeName(table.id)}`}) as r`))
        .rows[0]?.r
    expect(await exists()).not.toBeNull()
    await h.jobs.emptyTrash(new Date(Date.now() + 1000))
    expect(await exists()).toBeNull()
    expect(await shop.names()).toEqual(['A', 'B', 'không số'])
  })
})

describe('quyền trên bộ dữ liệu', () => {
  it('chưa cấp thì không thấy, cấp xem thì không sửa được, thu là mất ngay', async () => {
    const member = await h.createUser('member', DATA)
    const read = () => h.call(member.token, 'POST', `/v1/tables/${shop.orders.id}/query`, {})
    const write = () =>
      h.call(member.token, 'POST', `/v1/tables/${shop.orders.id}/records`, {
        records: [{ 'Mã đơn': 'C' }],
      })
    expect((await read()).status).toBe(404)
    const [group] = await h.services.db
      .insert(permissionGroups)
      .values({ name: crypto.randomUUID(), permissions: [], isDefault: false })
      .returning()
    await h.services.db.execute(sql`
      insert into permission_group_members (group_id, user_id)
      values (${group?.id}, ${member.user.id})`)
    const grant = (level?: string) =>
      shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
        groups: level ? [{ id: group?.id, level }] : [],
      })
    await grant('read')
    expect((await read()).status).toBe(200)
    expect((await write()).status).toBe(403)
    await grant('edit')
    expect((await write()).status).toBe(200)
    // Có quyền sửa dòng nhưng nhóm không có quyền dựng bảng.
    const build = await h.call(member.token, 'DELETE', `/v1/tables/${shop.orders.id}`)
    expect(build.status).toBe(403)
    await grant()
    expect((await read()).status).toBe(404)
  })

  it('bot vào MCP bằng mã của nó, chỉ thấy bộ được cấp và chỉ có công cụ dữ liệu', async () => {
    await h.app.listen({ host: '127.0.0.1', port: 0 })
    const { port } = h.app.server.address() as AddressInfo
    const [server] = await h.services.db
      .insert(agentServers)
      .values({ kind: 'hermes', name: 'Hermes', baseUrl: 'http://x.test', credential: 'x' })
      .returning()
    const [bot] = await h.services.db
      .insert(agents)
      .values({ serverId: server?.id ?? '', name: 'Bot kho', color: 'blue', shape: 'round' })
      .returning()
    const issued = await h.call(token, 'POST', `/v1/agents/${bot?.id}/token`, {})
    const secret = issued.body.token.token as string
    const client = new Client({ name: 'thử', version: '1' })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${secret}` } },
      }) as never,
    )
    const run = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args })
      const text = (result.content as { text: string }[])[0]?.text ?? ''
      return result.isError ? { error: text } : JSON.parse(text)
    }
    const tools = (await client.listTools()).tools.map(({ name }) => name)
    expect(tools).toContain('records_query')
    expect(tools).not.toContain('users_me')
    expect(tools).not.toContain('tables_create')
    expect(tools).not.toContain('bases_set_access')
    expect(await run('users_me', {})).toHaveProperty('error')
    expect((await run('bases_list', {})).items).toEqual([])
    await shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
      agents: [{ id: bot?.id, level: 'edit' }],
    })
    expect((await run('bases_list', {})).items).toHaveLength(1)
    const made = await run('records_create', {
      tableId: shop.orders.id,
      records: [{ 'Mã đơn': 'Từ bot' }],
      format: 'names',
    })
    const id = made.items[0].id
    const { items } = await shop.ok('GET', `/v1/tables/${shop.orders.id}/records/${id}/history`)
    expect(items[0]).toMatchObject({ actorKind: 'bot', actorName: 'Bot kho' })
    // Mã của bot chỉ dùng cho MCP.
    expect((await h.call(secret, 'GET', '/v1/bases')).status).toBe(401)
    await client.close()
  })

  it('Kanban và Lịch tự chọn cột chia nhóm, sai kiểu cột thì từ chối', async () => {
    const shop = await createShop(h, token)
    const path = `/v1/tables/${shop.orders.id}/views`
    const board = await shop.ok('POST', path, { name: 'Bảng việc', type: 'kanban' })
    expect(board).toMatchObject({ type: 'kanban', config: { by: shop.field('Trạng thái').id } })
    const month = await shop.ok('POST', path, {
      name: 'Lịch',
      type: 'calendar',
      config: { by: 'Hạn giao' },
    })
    expect(month.config.by).toBe(shop.field('Hạn giao').id)
    const wrong = await h.call(token, 'POST', path, {
      name: 'Sai',
      type: 'calendar',
      config: { by: 'Giá trị' },
    })
    expect(wrong.status).toBe(400)
    const url = `/v1/tables/${shop.customers.id}/views`
    const none = await h.call(token, 'POST', url, { name: 'Bảng', type: 'kanban' })
    expect(none.body.error.message).toContain('Kanban cần')
    // Đổi phần khác thì cột chia nhóm vẫn giữ nguyên.
    const by = shop.field('Phụ trách').id
    await shop.ok('PATCH', `/v1/views/${board.id}`, { config: { by } })
    const renamed = await shop.ok('PATCH', `/v1/views/${board.id}`, { config: { hidden: [] } })
    expect(renamed.config.by).toBe(by)
  })
})
