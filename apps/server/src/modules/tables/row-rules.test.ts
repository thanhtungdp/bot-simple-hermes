import type { Field, FileInfo, TableRecord } from '@simple/contracts'
import { permissionGroupMembers, permissionGroups } from '@simple/db'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, DATA, type Shop } from '../../../test/tables-kit'
import { storeOf } from './columns'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let lan: Someone
let nam: Someone
let shop: Shop
let zone: Field
let sales: string
let office: string
let rows: Record<string, TableRecord>
let north: TableRecord
let south: TableRecord

const group = async (name: string, people: Someone[]) => {
  const { db } = h.services
  const [row] = await db
    .insert(permissionGroups)
    .values({ name: `${name} ${crypto.randomUUID()}`, permissions: [...DATA, 'chat.write'] })
    .returning()
  const groupId = row?.id ?? ''
  await db
    .insert(permissionGroupMembers)
    .values(people.map(({ user }) => ({ groupId, userId: user.id })))
  return groupId
}
const orders = () => `/v1/tables/${shop.orders.id}`
const share = (groups: object[]) =>
  shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, { groups, agents: [] })
const rule = (groupId: string, rules: object[]) =>
  h.call(owner.token, 'PATCH', `/v1/bases/${shop.base.id}/groups/${groupId}/rules`, { rules })
const mine = () => ({
  tableId: shop.orders.id,
  fieldId: shop.field('Phụ trách').id,
  value: null,
})
const bac = () => ({
  tableId: shop.customers.id,
  fieldId: zone.id,
  value: zone.choices.find(({ name }) => name === 'Bắc')?.id,
})
const see = async (who: Someone, body: object = {}, tableId = shop.orders.id) => {
  const url = `/v1/tables/${tableId}/query`
  const { status, body: page } = await h.call(who.token, 'POST', url, { format: 'names', ...body })
  expect(status).toBe(200)
  return page.items as TableRecord[]
}
const codes = async (who: Someone, body: object = {}) =>
  (await see(who, body)).map(({ fields }) => fields['Mã đơn'])
const patch = (who: Someone, id: string, fields: object) =>
  h.call(who.token, 'PATCH', `${orders()}/records`, { records: [{ id, fields }], format: 'names' })
const create = (who: Someone, fields: object) =>
  h.call(who.token, 'POST', `${orders()}/records`, { records: [fields], format: 'names' })

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  owner = await h.createUser('owner')
  lan = await h.createUser('member')
  nam = await h.createUser('member')
  shop = await createShop(h, owner.token)
  zone = await shop.ok('POST', `/v1/tables/${shop.customers.id}/fields`, {
    name: 'Vùng',
    type: 'select',
    choices: [{ name: 'Bắc' }, { name: 'Nam' }],
  })
  await shop.ok('POST', `${orders()}/fields`, { name: 'Ảnh', type: 'images' })
  const customers = await shop.add(shop.customers.id, [
    { Tên: 'Đại Phát', Vùng: 'Bắc' },
    { Tên: 'Cửu Long', Vùng: 'Nam' },
  ])
  north = customers[0] as TableRecord
  south = customers[1] as TableRecord
  const items = await shop.add(shop.orders.id, [
    { 'Mã đơn': 'L1', 'Giá trị': 5, 'Phụ trách': lan.user.id, Khách: [north.id, south.id] },
    { 'Mã đơn': 'L2', 'Giá trị': 7, 'Phụ trách': lan.user.id },
    { 'Mã đơn': 'N1', 'Giá trị': 100, 'Phụ trách': nam.user.id, Khách: [north.id] },
    { 'Mã đơn': 'KHÔNG AI', 'Giá trị': 1000 },
  ])
  rows = Object.fromEntries(items.map((item) => [String(item.fields['Mã đơn']), item]))
  sales = await group('Kinh doanh', [lan, nam])
  office = await group('Kế toán', [nam])
  await share([{ id: sales, level: 'edit' }])
  const { status, body } = await rule(sales, [mine(), bac()])
  expect(status).toBe(200)
  expect(body.groups.find((item: { id: string }) => item.id === sales).rules).toHaveLength(2)
})
afterAll(() => h.close())

const id = (code: string) => rows[code]?.id ?? ''

describe('đọc', () => {
  it('mỗi người chỉ thấy dòng của mình, quản trị thấy hết', async () => {
    expect(await codes(lan)).toEqual(['L1', 'L2'])
    expect(await codes(nam)).toEqual(['N1'])
    expect(await codes(owner)).toHaveLength(4)
    expect(await codes(lan, { search: 'n1' })).toEqual([])
    const anyone = { conditions: [{ field: 'Phụ trách', op: 'is', value: nam.user.id }] }
    expect(await codes(lan, { filter: anyone })).toEqual([])
  })

  it('đọc thẳng bằng mã, lịch sử, bình luận và dòng liên quan cũng bị chặn', async () => {
    const url = `${orders()}/records/${id('N1')}`
    for (const path of ['', '/history', '/related', '/comments']) {
      expect((await h.call(lan.token, 'GET', `${url}${path}`)).status).toBe(404)
      expect((await h.call(nam.token, 'GET', `${url}${path}`)).status).toBe(200)
    }
    expect((await h.call(lan.token, 'POST', `${url}/comments`, { text: 'chào' })).status).toBe(404)
  })

  it('tổng, số dòng và số trên trang tổng quan tính theo phần được xem', async () => {
    const body = { measures: [{ field: 'Giá trị', fn: 'sum' }] }
    const total = async (who: Someone) =>
      (await h.call(who.token, 'POST', `${orders()}/summary`, body)).body.total
    expect(await total(lan)).toMatchObject({ count: 2, values: [12] })
    expect(await total(nam)).toMatchObject({ count: 1, values: [100] })
    expect(await total(owner)).toMatchObject({ count: 4, values: [1112] })
    const { body: bases } = await h.call(lan.token, 'GET', '/v1/bases')
    const base = bases.items.find((item: { id: string }) => item.id === shop.base.id)
    expect(base).toMatchObject({ level: 'edit', partial: true })
    expect(base.tables.map(({ count }: { count: number }) => count)).toEqual([1, 2])
    const widget = await shop.ok('POST', `/v1/bases/${shop.base.id}/widgets`, {
      name: 'Doanh số',
      tableId: shop.orders.id,
      type: 'number',
      measure: { field: 'Giá trị', fn: 'sum' },
    })
    const data = await h.call(lan.token, 'POST', `/v1/widgets/${widget.id}/data`, {})
    expect(data.status).toBe(200)
    expect(JSON.stringify(data.body)).toContain('12')
    expect(JSON.stringify(data.body)).not.toContain('1112')
  })

  it('file xuất ra chỉ có dòng được xem', async () => {
    const file = async (who: Someone) =>
      (
        await h.app.inject({
          url: `${orders()}/export?as=csv`,
          headers: { authorization: `Bearer ${who.token}` },
        })
      ).body
    // Xuất file là một quyền riêng, xem được bảng chưa đủ.
    expect(await file(lan)).toContain('data.export')
    await h.services.db
      .update(permissionGroups)
      .set({ permissions: [...DATA, 'chat.write', 'data.export'] })
      .where(eq(permissionGroups.id, sales))
    expect(await file(lan)).toContain('L1')
    expect(await file(lan)).not.toContain('N1')
    expect(await file(owner)).toContain('N1')
  })

  it('liên kết tới dòng không được xem thì còn liên kết, không có tên', async () => {
    const [first] = await see(lan)
    expect(first?.fields.Khách).toEqual([
      { id: north.id, title: 'Đại Phát' },
      { id: south.id, title: null },
    ])
    // Lưu lại ô đó không làm mất liên kết mà người này không thấy tên.
    const { status, body } = await patch(lan, id('L1'), { Khách: [south.id] })
    expect(status).toBe(200)
    expect(body.items[0].fields.Khách).toEqual([{ id: south.id, title: null }])
    await patch(owner, id('L1'), { Khách: [north.id, south.id] })
    const related = `/v1/tables/${shop.customers.id}/records/${north.id}/related`
    const groups = (await h.call(lan.token, 'GET', related)).body.groups
    expect(groups).toMatchObject([{ count: 1, items: [{ title: 'L1' }] }])
  })

  it('file nằm trong dòng không được xem thì không tải được', async () => {
    const upload = await h.app.inject({
      method: 'POST',
      url: `${orders()}/files?name=a.png`,
      headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'image/png' },
      payload: Buffer.from('a'),
    })
    const { id: fileId } = upload.json() as FileInfo
    await patch(owner, id('N1'), { Ảnh: [fileId] })
    const get = async (who: Someone) =>
      (await h.call(who.token, 'GET', `/v1/files/${fileId}`)).status
    expect([await get(owner), await get(nam), await get(lan)]).toEqual([200, 200, 404])
  })

  it('chỉ gọi tên được người thấy dòng, chuyển dòng đi thì người cũ hết đọc được bình luận', async () => {
    const [moved] = await shop.add(shop.orders.id, [
      { 'Mã đơn': 'CHUYỂN', 'Phụ trách': lan.user.id },
    ])
    const recordId = moved?.id ?? ''
    const url = `${orders()}/records/${recordId}/comments`
    const { body: room } = await h.call(lan.token, 'POST', `${url}/open`, {})
    const messages = `/v1/conversations/${room.id}/messages`
    expect((await h.call(lan.token, 'GET', messages)).status).toBe(200)
    const readers = async () =>
      (await h.call(lan.token, 'GET', `/v1/conversations/${room.id}/members`)).body.items.map(
        (user: { id: string }) => user.id,
      )
    expect(await readers()).toContain(lan.user.id)
    expect(await readers()).not.toContain(nam.user.id)
    await patch(owner, recordId, { 'Phụ trách': nam.user.id })
    expect((await h.call(lan.token, 'GET', messages)).status).toBe(404)
    await shop.ok('POST', `${orders()}/records/delete`, { ids: [recordId] })
  })
})

describe('ghi', () => {
  it('không sửa, xóa hay khôi phục được dòng ngoài phần của mình', async () => {
    expect((await patch(lan, id('N1'), { 'Giá trị': 1 })).status).toBe(404)
    const remove = await h.call(lan.token, 'POST', `${orders()}/records/delete`, {
      ids: [id('N1'), id('L2')],
    })
    expect(remove.body.ids).toEqual([id('L2')])
    const trash = await h.call(nam.token, 'GET', '/v1/data-trash')
    expect(trash.body.items.map((item: { id: string }) => item.id)).not.toContain(id('L2'))
    const restore = (who: Someone) =>
      h.call(who.token, 'POST', `${orders()}/records/restore`, { ids: [id('L2')] })
    expect((await restore(nam)).body.ids).toEqual([])
    expect((await restore(lan)).body.ids).toEqual([id('L2')])
  })

  it('dòng mới tự thành của người thêm, không đẩy được dòng ra ngoài phần của mình', async () => {
    const made = await create(lan, { 'Mã đơn': 'L3' })
    expect(made.status).toBe(200)
    expect(made.body.items[0].fields['Phụ trách']).toBe('Anh Tùng')
    expect(await codes(nam)).not.toContain('L3')
    const other = await create(lan, { 'Mã đơn': 'X', 'Phụ trách': nam.user.id })
    expect(other.status).toBe(403)
    expect(other.body.error.message).toContain('ngoài phần')
    const given = await patch(lan, made.body.items[0].id, { 'Phụ trách': nam.user.id })
    expect(given.status).toBe(403)
    await shop.ok('POST', `${orders()}/records/delete`, { ids: [made.body.items[0].id] })
  })

  it('không đổi được cấu trúc của bộ mình chỉ thấy một phần', async () => {
    const { token } = lan
    const base = `/v1/bases/${shop.base.id}`
    const calls = [
      h.call(token, 'POST', `${orders()}/fields`, { name: 'Lậu', type: 'text' }),
      h.call(token, 'DELETE', `/v1/fields/${shop.field('Phụ trách').id}`),
      h.call(token, 'DELETE', orders()),
      h.call(token, 'GET', `${base}/access`),
      h.call(token, 'PATCH', `${base}/groups/${sales}/rules`, { rules: [] }),
      h.call(token, 'PATCH', `${base}/access`, { groups: [{ id: office, level: 'edit' }] }),
      h.call(token, 'GET', `${orders()}/automations`),
      h.call(token, 'GET', `${orders()}/forms`),
      h.call(token, 'POST', `${base}/widgets/suggest`, {}),
    ]
    expect((await Promise.all(calls)).map(({ status }) => status)).toEqual(calls.map(() => 403))
    // Bộ khác thì vẫn tạo và sửa như thường.
    const own = await h.call(token, 'POST', '/v1/bases', { name: `Riêng ${crypto.randomUUID()}` })
    expect(own.status).toBe(200)
    const table = await h.call(token, 'POST', `/v1/bases/${own.body.id}/tables`, {
      name: 'Của Lan',
    })
    expect(table.status).toBe(200)
  })
})

describe('nhiều nhóm và đổi quy tắc', () => {
  it('nhóm chỉ xem thấy hết, nhóm được sửa thấy phần mình: xem hết, sửa phần mình', async () => {
    await share([
      { id: sales, level: 'edit' },
      { id: office, level: 'read' },
    ])
    expect(await codes(nam)).toHaveLength(4)
    expect(await codes(lan)).toEqual(['L1', 'L2'])
    const refused = await patch(nam, id('L1'), { 'Giá trị': 1 })
    expect(refused.status).toBe(403)
    expect(refused.body.error.message).toContain('chỉ được xem')
    expect((await patch(nam, id('N1'), { 'Giá trị': 101 })).status).toBe(200)
    await share([{ id: sales, level: 'edit' }])
  })

  it('cột đang giữ quy tắc không xóa hay đổi loại được', async () => {
    const url = `/v1/fields/${shop.field('Phụ trách').id}`
    expect((await h.call(owner.token, 'DELETE', url)).status).toBe(409)
    const change = await h.call(owner.token, 'PATCH', url, { type: 'text', acceptLoss: true })
    expect(change.status).toBe(409)
  })

  it('quy tắc sai cột hoặc sai giá trị bị từ chối', async () => {
    const bad = [
      { ...mine(), fieldId: shop.field('Mã đơn').id },
      { ...mine(), value: lan.user.id },
      { ...mine(), fieldId: shop.field('Trạng thái').id },
      { ...bac(), tableId: shop.orders.id },
    ]
    for (const item of bad) expect((await rule(sales, [item])).status).toBe(400)
    expect((await rule(sales, [mine(), mine()])).status).toBe(400)
  })

  it('PostgreSQL tự chặn cả câu truy vấn quên lọc, còn việc nền vẫn thấy đủ', async () => {
    const count = (userId?: string) =>
      h.services.db.transaction(async (tx) => {
        if (userId) await tx.execute(sql`select public.simple_enter(${userId}::uuid)`)
        const { rows: found } = await tx.execute<{ n: number }>(
          sql`select count(*)::int as n from ${storeOf(shop.orders.id)} where deleted_at is null`,
        )
        return found[0]?.n
      })
    expect([await count(lan.user.id), await count(), await count(owner.user.id)]).toEqual([2, 4, 4])
  })

  it('bỏ quy tắc thì thấy lại hết, xóa cả nhóm thì cột cũ xóa được', async () => {
    expect((await rule(sales, [])).status).toBe(200)
    expect(await codes(lan)).toHaveLength(4)
    await rule(office, [mine()])
    await shop.ok('DELETE', `/v1/permission-groups/${office}`)
    await shop.ok('DELETE', `/v1/fields/${shop.field('Phụ trách').id}`)
    const { rows: left } = await h.services.db.execute(sql`
      select 1 from pg_policies where tablename = ${`t_${shop.orders.id.replaceAll('-', '')}`}`)
    expect(left).toHaveLength(0)
  })
})
