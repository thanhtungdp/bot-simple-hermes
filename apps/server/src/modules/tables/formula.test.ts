import type { Field, TableRecord } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'

let h: Harness
let token: string
let shop: Shop
let payments: { id: string }
let products: { id: string }
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  const table = (name: string, fields: object[]) =>
    shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, { name, fields })
  payments = await table('Thu tiền', [
    { name: 'Phiếu', type: 'text' },
    { name: 'Khách', type: 'link', linkTableId: shop.customers.id },
    { name: 'Số tiền', type: 'money' },
  ])
  products = await table('Sản phẩm', [
    { name: 'Tên', type: 'text' },
    { name: 'Giá bán', type: 'money' },
  ])
  await shop.add(shop.customers.id, [{ Tên: 'Đại Phát' }, { Tên: 'Sao Mai' }])
  await shop.add(products.id, [{ Tên: 'Ray trượt', 'Giá bán': 50_000 }])
  await field(shop.orders.id, { name: 'Hàng', type: 'link', linkTableId: products.id })
  await shop.add(shop.orders.id, [
    {
      'Mã đơn': 'A',
      Khách: 'Đại Phát',
      'Số lượng': 10,
      'Giá trị': 1000,
      Hàng: 'Ray trượt',
      'Trạng thái': 'Đã giao',
      'Hạn giao': '2026-12-31',
    },
    { 'Mã đơn': 'B', Khách: 'Đại Phát', 'Số lượng': 4, 'Giá trị': 500, 'Trạng thái': 'Mới' },
    { 'Mã đơn': 'C', Khách: 'Sao Mai', 'Giá trị': 70 },
  ])
  await shop.add(payments.id, [{ Phiếu: 'T1', Khách: 'Đại Phát', 'Số tiền': 300 }])
})
afterAll(() => h.close())

const field = (tableId: string, body: object): Promise<Field> =>
  shop.ok('POST', `/v1/tables/${tableId}/fields`, body as Record<string, unknown>)
const formula = (tableId: string, name: string, text: string) =>
  field(tableId, { name, type: 'formula', formula: text })
const check = (tableId: string, text: string) =>
  shop.ok('POST', `/v1/tables/${tableId}/formula/check`, { text })
const column = async (tableId: string, name: string, body = {}) =>
  (await shop.query(tableId, body)).items.map(({ fields }: TableRecord) => fields[name])

describe('công thức trong một dòng', () => {
  it('nhân, cộng, lấy giá của sản phẩm được liên kết và giữ loại tiền', async () => {
    const made = await formula(
      shop.orders.id,
      'Thành tiền',
      '= {số lượng} × {Hàng.Giá bán} * (1 + 10%)',
    )
    expect(made.formula).toMatchObject({
      text: '{Số lượng} * {Hàng.Giá bán} * (1 + 0.1)',
      result: 'money',
      tables: [products.id],
      error: null,
    })
    expect(await column(shop.orders.id, 'Thành tiền')).toEqual([550_000, undefined, undefined])
  })

  it('cột chỉ lấy nguyên một cột ở bảng khác thì được báo là lấy từ bảng khác', async () => {
    const price = await formula(shop.orders.id, 'Giá bán', '{Hàng.Giá bán}')
    expect(price.formula).toMatchObject({ lookup: true, text: '{Hàng.Giá bán}', result: 'money' })
    const doubled = await formula(shop.orders.id, 'Giá đôi', '{Hàng.Giá bán} * 2')
    expect(doubled.formula).toMatchObject({ lookup: false })
    await h.call(token, 'DELETE', `/v1/fields/${price.id}`)
    await h.call(token, 'DELETE', `/v1/fields/${doubled.id}`)
  })

  it('điều kiện, ngày, chữ và ô trống', async () => {
    const value = async (text: string) => {
      const { error, samples } = await check(shop.orders.id, text)
      return error ?? samples.map((item: { value: unknown }) => item.value)
    }
    expect(await value('IF({Trạng thái} = "đã giao", {Giá trị}, 0)')).toEqual([1000, 0, 0])
    expect(await value('{Hạn giao} + 1')).toEqual(['2027-01-01', null, null])
    expect(await value('{Hạn giao} - {Hạn giao}')).toEqual([0, null, null])
    expect(await value('{Mã đơn} & "-" & {Số lượng}')).toEqual(['A-10', 'B-4', 'C-'])
    expect(await value('{Giá trị} / {Số lượng}')).toEqual([100, 125, null])
    expect(await value('{Giá trị} / 0')).toEqual([null, null, null])
    expect(await value('ISBLANK({Số lượng})')).toEqual([false, false, true])
    expect(await value('MAX({Số lượng}, 5; 7)')).toEqual([10, 7, 7])
    expect(await value('ROUND({Giá trị}, -3)')).toEqual([1000, 1000, 0])
    expect(await value('5 - (3 - 1)')).toEqual([3, 3, 3])
    expect(await value('{Hạn giao} + 999999999999999999')).toHaveLength(3)
  })

  it('lỗi được nói rõ, và không lưu được công thức sai', async () => {
    const problem = async (text: string) => (await check(shop.orders.id, text)).error
    expect(await problem('{Số lượn} * 2')).toContain('Không có cột "Số lượn"')
    expect(await problem('{Trạng thái} = "Xong"')).toContain('Đã giao')
    expect(await problem('{Số lượng} * ')).toContain('chưa viết xong')
    expect(await problem('{Mã đơn} * 2')).toContain('cần số')
    expect(await problem('SUM({Số lượng})')).toContain('bảng khác')
    expect(await problem('TONG(1)')).toContain('Không có hàm TONG')
    expect(await problem('{Giá trị} * 1.000')).toContain('viết liền như 1000')
    expect(await problem('drop table users')).toBeTruthy()
    expect(await problem(`"'); drop table users; --"`)).toBeNull()
    const saved = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/fields`, {
      name: 'Sai',
      type: 'formula',
      formula: '{Không có}',
    })
    expect(saved.status).toBe(400)
  })
})

describe('cộng từ bảng khác', () => {
  it('công nợ là tiền hàng trừ tiền đã thu, công thức gọi được công thức khác', async () => {
    await formula(shop.customers.id, 'Đã mua', 'SUM({Đơn hàng.Giá trị})')
    const debt = await formula(shop.customers.id, 'Còn nợ', '{Đã mua} - SUM({Thu tiền.Số tiền})')
    expect(debt.formula?.tables).toEqual(expect.arrayContaining([shop.orders.id, payments.id]))
    expect(await column(shop.customers.id, 'Còn nợ')).toEqual([1200, 70])
    await formula(shop.customers.id, 'Đơn xong', 'COUNT({Đơn hàng.Trạng thái} = "Đã giao")')
    expect(await column(shop.customers.id, 'Đơn xong')).toEqual([1, 0])
    await formula(shop.customers.id, 'Tiền hàng', 'SUM({Đơn hàng.Thành tiền})')
    expect(await column(shop.customers.id, 'Tiền hàng')).toEqual([550_000, 0])
  })

  it('lọc, sắp xếp, tính tổng và xuất file theo cột công thức', async () => {
    const above = { filter: { conditions: [{ field: 'Còn nợ', op: 'gt', value: '1 nghìn' }] } }
    expect(await column(shop.customers.id, 'Tên', above)).toEqual(['Đại Phát'])
    const sorts = [{ field: 'Còn nợ' }]
    expect(await column(shop.customers.id, 'Tên', { sorts })).toEqual(['Sao Mai', 'Đại Phát'])
    const summary = await shop.ok('POST', `/v1/tables/${shop.customers.id}/summary`, {
      measures: [{ field: 'Còn nợ', fn: 'sum' }],
    })
    expect(summary.total.values).toEqual([1270])
    const file = await h.app.inject({
      url: `/v1/tables/${shop.customers.id}/export?as=csv&query=${encodeURIComponent('{"fields":["Tên","Còn nợ"]}')}`,
      headers: { authorization: `Bearer ${token}` },
    })
    expect(file.body).toContain('Đại Phát,1200')
  })

  it('gom một lượt cho cả bảng vẫn ra đúng như tính từng dòng', async () => {
    const { customers, orders } = shop
    await formula(orders.id, 'Nợ của khách', '{Khách.Còn nợ}')
    await formula(customers.id, 'Đơn lớn', 'SUM({Đơn hàng.Giá trị}, {Đơn hàng.Giá trị} > 600) + 1')
    const names = (tableId: string, body: object) =>
      column(tableId, tableId === orders.id ? 'Mã đơn' : 'Tên', body)
    const desc = (name: string) => [{ field: name, desc: true }]
    expect(await names(orders.id, { sorts: desc('Nợ của khách') })).toEqual(['A', 'B', 'C'])
    expect(await names(orders.id, { sorts: [{ field: 'Nợ của khách' }] })).toEqual(['C', 'A', 'B'])
    expect(await column(customers.id, 'Đơn lớn', { sorts: desc('Đơn lớn') })).toEqual([1001, 1])
    const search = { sorts: desc('Còn nợ'), search: 'sao' }
    expect(await names(customers.id, search)).toEqual(['Sao Mai'])
    const either = [
      { field: 'Còn nợ', op: 'gt', value: 1000 },
      { field: 'Tên', op: 'contains', value: 'sao' },
    ]
    for (const [match, found] of [
      ['any', ['Đại Phát', 'Sao Mai']],
      ['all', []],
    ] as const) {
      const body = { filter: { match, conditions: either } }
      expect(await names(customers.id, { ...body, sorts: desc('Còn nợ') })).toEqual(found)
      const { total } = await shop.ok('POST', `/v1/tables/${customers.id}/summary`, body)
      expect(total.count).toBe(found.length)
    }
    // Khách chưa có đơn nào thì tổng là 0, không phải ô trống.
    const [fresh] = await shop.add(customers.id, [{ Tên: 'Mới Mở' }])
    expect(await names(customers.id, { sorts: [{ field: 'Còn nợ' }], limit: 1 })).toEqual([
      'Mới Mở',
    ])
    await shop.ok('POST', `/v1/tables/${customers.id}/records/delete`, { ids: [fresh?.id] })
  })

  it('không đi vòng tròn, không ghi vào được, dòng đã xóa không được tính', async () => {
    const fields: Field[] = (await shop.ok('GET', `/v1/tables/${shop.customers.id}`)).fields
    const bought = fields.find(({ name }) => name === 'Đã mua')
    const loop = await h.call(token, 'PATCH', `/v1/fields/${bought?.id}`, { formula: '{Còn nợ}' })
    expect(loop.body.error.message).toContain('vòng tròn')
    const write = await h.call(token, 'POST', `/v1/tables/${shop.customers.id}/records`, {
      records: [{ Tên: 'X', 'Còn nợ': 1 }],
    })
    expect(write.status).toBe(400)
    const order = (await shop.query(shop.orders.id, { search: 'B' })).items.find(
      (item) => item.fields['Mã đơn'] === 'B',
    )
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids: [order?.id] })
    expect(await column(shop.customers.id, 'Đã mua')).toEqual([1000, 70])
  })

  it('đổi tên cột thì công thức đổi theo, xóa cột thì báo lỗi chứ bảng vẫn mở được', async () => {
    const value = shop.field('Giá trị')
    await shop.ok('PATCH', `/v1/fields/${value.id}`, { name: 'Tổng đơn' })
    const read = async (name: string) =>
      ((await shop.ok('GET', `/v1/tables/${shop.customers.id}`)).fields as Field[]).find(
        (item) => item.name === name,
      )?.formula
    expect((await read('Đã mua'))?.text).toBe('SUM({Đơn hàng.Tổng đơn})')
    await shop.ok('DELETE', `/v1/fields/${value.id}`)
    expect((await read('Còn nợ'))?.error).toBeTruthy()
    expect(await column(shop.customers.id, 'Tên')).toEqual(['Đại Phát', 'Sao Mai'])
    await shop.ok('POST', `/v1/fields/${value.id}/restore`)
    expect(await column(shop.customers.id, 'Còn nợ')).toEqual([700, 70])
  })
})
