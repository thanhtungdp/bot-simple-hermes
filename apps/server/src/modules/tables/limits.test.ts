import type { Field, TableRecord } from '@simple/contracts'
import { permissionGroupMembers, permissionGroups } from '@simple/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, DATA, type Shop } from '../../../test/tables-kit'
import { readersAmong } from './access'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
/** Chỉ ở nhóm Kinh doanh. */
let lan: Someone
/** Ở cả nhóm Kinh doanh và Kế toán. */
let nam: Someone
let shop: Shop
let sales: string
let office: string
let profit: Field
let double: Field
let order: TableRecord

const group = async (name: string, people: Someone[]) => {
  const { db } = h.services
  const [row] = await db
    .insert(permissionGroups)
    .values({ name: `${name} ${crypto.randomUUID()}`, permissions: [...DATA, 'data.export'] })
    .returning()
  const groupId = row?.id ?? ''
  await db
    .insert(permissionGroupMembers)
    .values(people.map(({ user }) => ({ groupId, userId: user.id })))
  return groupId
}
const orders = () => `/v1/tables/${shop.orders.id}`
const customers = () => `/v1/tables/${shop.customers.id}`
const limit = (body: { tables?: object[]; fields?: object[] }, groupId = sales) =>
  h.call(owner.token, 'PATCH', `/v1/bases/${shop.base.id}/groups/${groupId}/limits`, {
    tables: [],
    fields: [],
    ...body,
  })
const hide = (name: string, level = 'none') => ({ fieldId: shop.field(name).id, level })
const read = async (who: Someone, url: string, body?: object) => {
  const { status, body: data } = await h.call(who.token, body ? 'POST' : 'GET', url, body as never)
  return { status, data, text: JSON.stringify(data) }
}
const find = async (who: Someone, body: object) =>
  (await read(who, `${orders()}/query`, { format: 'names', ...body })).data.items?.length
const patch = (who: Someone, fields: object) =>
  h.call(who.token, 'PATCH', `${orders()}/records`, {
    records: [{ id: order.id, fields }],
    format: 'names',
  })

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  owner = await h.createUser('owner')
  lan = await h.createUser('member')
  nam = await h.createUser('member')
  shop = await createShop(h, owner.token)
  const formula = (name: string, text: string) =>
    shop.ok('POST', `${orders()}/fields`, { name, type: 'formula', formula: text })
  profit = await formula('Lãi', '{Giá trị} * 0.1')
  double = await formula('Lãi gấp đôi', '{Lãi} * 2')
  await shop.ok('POST', `${customers()}/fields`, {
    name: 'Tổng mua',
    type: 'formula',
    formula: 'SUM({Đơn hàng.Giá trị})',
  })
  const [customer] = await shop.add(shop.customers.id, [
    { Tên: 'Đại Phát', 'Điện thoại': '0909111222' },
  ])
  const [first] = await shop.add(shop.orders.id, [
    { 'Mã đơn': 'D1', 'Giá trị': 777123, 'Số lượng': 5, Khách: [customer?.id] },
  ])
  order = first as TableRecord
  await shop.ok('PATCH', `${orders()}/records`, {
    records: [{ id: order.id, fields: { 'Giá trị': 888456, 'Số lượng': 6 } }],
  })
  sales = await group('Kinh doanh', [lan, nam])
  office = await group('Kế toán', [nam])
  await shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
    groups: [{ id: sales, level: 'edit' }],
    agents: [],
  })
})
afterAll(() => h.close())

describe('ẩn cột', () => {
  beforeAll(async () => {
    const { status, body } = await limit({ fields: [hide('Giá trị'), hide('Số lượng', 'read')] })
    expect(status).toBe(200)
    const saved = body.groups.find(({ id }: { id: string }) => id === sales)
    expect(saved.limits.fields).toHaveLength(2)
  })

  it('cột bị ẩn và công thức tính từ nó biến mất ở mọi nơi đọc', async () => {
    const table = await read(lan, orders())
    const names = table.data.fields.map(({ name }: Field) => name)
    expect(names).toContain('Số lượng')
    for (const name of ['Giá trị', 'Lãi', 'Lãi gấp đôi']) expect(names).not.toContain(name)
    expect(table.text).not.toContain(shop.field('Giá trị').id)
    const theirs = await read(lan, customers())
    expect(theirs.data.fields.map(({ name }: Field) => name)).not.toContain('Tổng mua')

    const url = `${orders()}/records/${order.id}`
    for (const { status, text } of [
      await read(lan, `${orders()}/query`, {}),
      await read(lan, `${orders()}/query`, { format: 'names' }),
      await read(lan, url),
      await read(lan, `${url}/history`),
      await read(lan, `${customers()}/query`, { format: 'names' }),
    ]) {
      expect(status).toBe(200)
      expect(text).not.toMatch(/777123|888456|Giá trị|Lãi/)
    }
    const history = await read(lan, `${url}/history`)
    expect(history.text).toContain('Số lượng')
    expect((await read(owner, `${url}/history`)).text).toContain('Giá trị')
    const file = await h.app.inject({
      method: 'GET',
      url: `${orders()}/export?as=csv`,
      headers: { authorization: `Bearer ${lan.token}` },
    })
    expect(file.statusCode).toBe(200)
    expect(file.body).toContain('Số lượng')
    expect(file.body).not.toMatch(/888456|Giá trị|Lãi/)
  })

  it('không dò được giá trị qua tìm, lọc, sắp xếp hay cộng', async () => {
    expect(await find(owner, { search: '888456' })).toBe(1)
    expect(await find(lan, { search: '888456' })).toBe(0)
    expect(await find(lan, { search: 'd1' })).toBe(1)
    for (const field of ['Giá trị', shop.field('Giá trị').id, profit.id, double.id]) {
      const filter = { conditions: [{ field, op: 'gt', value: 1 }] }
      expect((await read(lan, `${orders()}/query`, { filter })).status).toBe(400)
      expect((await read(lan, `${orders()}/query`, { sorts: [{ field }] })).status).toBe(400)
      const measures = [{ field, fn: 'sum' }]
      expect((await read(lan, `${orders()}/summary`, { measures })).status).toBe(400)
      expect((await read(lan, `${orders()}/query`, { fields: [field] })).status).toBe(400)
    }
  })

  it('cột chỉ xem thì đọc được mà không ghi được, cột ẩn thì không ghi được', async () => {
    const { data } = await read(lan, orders())
    expect(data.fields.find(({ name }: Field) => name === 'Số lượng').locked).toBe(true)
    expect((await patch(lan, { 'Số lượng': 9 })).status).toBe(400)
    expect((await patch(lan, { 'Giá trị': 9 })).status).toBe(400)
    expect((await patch(lan, { 'Mã đơn': 'D1 mới' })).status).toBe(200)
    // Người không thấy cột giá sửa dòng thì phần chữ để tìm của cột giá vẫn còn.
    expect(await find(owner, { search: '888456' })).toBe(1)
    expect((await patch(lan, { 'Mã đơn': 'D1' })).status).toBe(200)
    const upsert = { keyField: 'Số lượng', records: [{ 'Số lượng': 6, 'Mã đơn': 'X' }] }
    expect((await read(lan, `${orders()}/upsert`, upsert)).status).toBe(403)
    const created = await h.call(lan.token, 'POST', `${orders()}/records`, {
      records: [{ 'Mã đơn': 'D2' }],
    })
    expect(created.status).toBe(200)
    await shop.ok('POST', `${orders()}/records/delete`, { ids: [created.body.items[0].id] })
  })

  it('cách xem dùng cột ẩn: không lộ, và người khác sửa thì phần đó còn nguyên', async () => {
    const view = await shop.ok('POST', `${orders()}/views`, {
      name: 'Đơn lớn',
      config: {
        filter: { conditions: [{ field: 'Giá trị', op: 'gt', value: 424242 }] },
        sorts: [{ field: 'Giá trị', desc: true }],
      },
    })
    expect((await read(lan, orders())).text).not.toContain('424242')
    expect(await find(lan, { viewId: view.id })).toBe(1)
    const changed = await h.call(lan.token, 'PATCH', `/v1/views/${view.id}`, {
      config: { sorts: [{ field: 'Mã đơn' }], filter: { conditions: [] } },
    })
    expect(changed.status).toBe(200)
    expect(JSON.stringify(changed.body)).not.toContain('424242')
    const mine = (await read(owner, orders())).data.views.find(
      ({ id }: { id: string }) => id === view.id,
    )
    expect(mine.config.filter.conditions).toHaveLength(1)
    expect(mine.config.sorts).toHaveLength(2)
  })

  it('ô tổng quan tính từ cột ẩn không hiện', async () => {
    const add = (name: string, field: string) =>
      shop.ok('POST', `/v1/bases/${shop.base.id}/widgets`, {
        name,
        tableId: shop.orders.id,
        type: 'number',
        measure: { field, fn: 'sum' },
      })
    const secret = await add('Biên lãi', 'Lãi')
    await add('Tổng số lượng', 'Số lượng')
    const list = await read(lan, `/v1/bases/${shop.base.id}/widgets`)
    expect(list.data.items.map(({ name }: { name: string }) => name)).toEqual(['Tổng số lượng'])
    expect((await read(lan, `/v1/widgets/${secret.id}/data`, {})).status).toBe(400)
  })

  it('người bị che một phần không đổi được cấu trúc, nên không tự gỡ được', async () => {
    const base = (await read(lan, '/v1/bases')).data.items[0]
    expect(base).toMatchObject({ level: 'edit', partial: true })
    const add = await read(lan, `${orders()}/fields`, { name: 'Trộm', type: 'text' })
    expect(add.status).toBe(403)
    const open = `/v1/bases/${shop.base.id}/groups/${sales}/limits`
    expect((await h.call(lan.token, 'PATCH', open, { tables: [], fields: [] })).status).toBe(403)
    // Bộ của chính họ thì dựng được, nhưng công thức không kéo được cột bị ẩn sang.
    const own = await h.call(lan.token, 'POST', '/v1/bases', { name: 'Của Lan' })
    const { body: mine } = await h.call(lan.token, 'POST', `/v1/bases/${own.body.id}/tables`, {
      name: 'Theo dõi',
      fields: [
        { name: 'Tên', type: 'text' },
        { name: 'Đơn', type: 'link', linkTableId: shop.orders.id },
      ],
    })
    for (const column of ['Giá trị', 'Lãi']) {
      const formula = { name: 'Dò', type: 'formula', formula: `{Đơn.${column}}` }
      expect((await read(lan, `/v1/tables/${mine.id}/fields`, formula)).status).toBe(400)
    }
    const fine = { name: 'Dò', type: 'formula', formula: '{Đơn.Số lượng}' }
    expect((await read(lan, `/v1/tables/${mine.id}/fields`, fine)).status).toBe(200)
  })

  it('không ẩn được cột tên, và không nhận cột của bộ khác', async () => {
    expect((await limit({ fields: [hide('Mã đơn')] })).status).toBe(400)
    const field = { fieldId: crypto.randomUUID(), level: 'none' }
    expect((await limit({ fields: [field] })).status).toBe(400)
  })

  it('ở thêm một nhóm không bị ẩn thì thấy', async () => {
    const names = async () => (await read(nam, orders())).data.fields.map(({ name }: Field) => name)
    expect(await names()).not.toContain('Giá trị')
    await shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
      groups: [
        { id: sales, level: 'edit' },
        { id: office, level: 'read' },
      ],
    })
    expect(await names()).toContain('Giá trị')
    // Nhóm kia chỉ được xem, nên cột này cũng chỉ xem.
    expect((await patch(nam, { 'Giá trị': 1 })).status).toBe(400)
    expect((await patch(nam, { 'Mã đơn': 'D1' })).status).toBe(200)
  })
})

describe('mức riêng của từng bảng', () => {
  beforeAll(async () => {
    await limit({ tables: [{ tableId: shop.orders.id, level: 'none' }] })
    await limit({ tables: [{ tableId: shop.orders.id, level: 'none' }] }, office)
  })

  it('bảng bị ẩn coi như không có', async () => {
    const [base] = (await read(lan, '/v1/bases')).data.items.filter(
      ({ id }: { id: string }) => id === shop.base.id,
    )
    expect(base.tables.map(({ id }: { id: string }) => id)).toEqual([shop.customers.id])
    const url = `${orders()}/records/${order.id}`
    for (const path of [orders(), url, `${url}/history`, `${url}/comments`]) {
      expect((await read(lan, path)).status).toBe(404)
    }
    expect((await read(lan, `${orders()}/query`, {})).status).toBe(404)
    const list = await read(lan, `${customers()}/query`, {})
    const related = await read(lan, `${customers()}/records/${list.data.items[0].id}/related`)
    expect(related.data.groups).toEqual([])
    expect((await read(lan, `/v1/bases/${shop.base.id}/widgets`)).data.items).toEqual([])
    const { db } = h.services
    const place = { baseId: shop.base.id, tableId: shop.orders.id }
    const people = [lan.user.id, owner.user.id]
    expect(await readersAmong(db, place, people)).toEqual([owner.user.id])
  })

  it('một bảng chỉ xem trong bộ được sửa, và ngược lại', async () => {
    await limit({ tables: [{ tableId: shop.orders.id, level: 'read' }] })
    expect((await read(lan, orders())).data.level).toBe('read')
    expect((await patch(lan, { 'Mã đơn': 'X' })).status).toBe(403)
    const add = { records: [{ Tên: 'Khách mới' }] }
    expect((await read(lan, `${customers()}/records`, add)).status).toBe(200)

    await shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
      groups: [{ id: sales, level: 'read' }],
    })
    await limit({ tables: [{ tableId: shop.orders.id, level: 'edit' }] })
    expect((await patch(lan, { 'Mã đơn': 'D1' })).status).toBe(200)
    expect((await read(lan, `${customers()}/records`, add)).status).toBe(403)
  })

  it('đi cùng quy tắc xem dòng: nhóm không vào được bảng thì không mở thêm dòng', async () => {
    const rules = (groupId: string, list: object[]) =>
      shop.ok('PATCH', `/v1/bases/${shop.base.id}/groups/${groupId}/rules`, { rules: list })
    await shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, {
      groups: [
        { id: sales, level: 'edit' },
        { id: office, level: 'edit' },
      ],
    })
    await limit({})
    await rules(sales, [
      { tableId: shop.orders.id, fieldId: shop.field('Phụ trách').id, value: null },
    ])
    expect(await find(nam, {})).toBe(0)
    await limit({}, office)
    expect(await find(nam, {})).toBe(1)
    await rules(sales, [])
  })
})
