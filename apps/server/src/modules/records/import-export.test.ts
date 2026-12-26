import { inflateRawSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'

let h: Harness
let token: string
let shop: Shop
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
    name: 'Số phiếu',
    type: 'auto',
    auto: { prefix: 'PX-', digits: 4, start: 100 },
  })
  await shop.add(shop.customers.id, [{ Tên: 'Đại lý Sáu' }, { Tên: 'Tiệm Bảy' }])
  await shop.add(shop.orders.id, [
    {
      'Mã đơn': '=1+1',
      Khách: ['Đại lý Sáu', 'Tiệm Bảy'],
      'Giá trị': 1_250_000,
      'Số lượng': 2.5,
      'Trạng thái': 'Mới',
      'Hạn giao': '2026-12-31',
      'Đã xuất hóa đơn': true,
    },
    { 'Mã đơn': 'B & <C>', 'Trạng thái': 'Đã giao' },
  ])
})
afterAll(() => h.close())

const download = (as: string, query: object = {}, who = token) =>
  h.app.inject({
    url: `/v1/tables/${shop.orders.id}/export?as=${as}&query=${encodeURIComponent(JSON.stringify(query))}`,
    headers: { authorization: `Bearer ${who}` },
  })

/** Đọc mục lục ở cuối file zip rồi giải nén một file bên trong. */
function unzip(zip: Buffer, name: string): string {
  for (let at = zip.readUInt32LE(zip.length - 6); zip.readUInt32LE(at) === 0x02014b50; ) {
    const length = zip.readUInt16LE(at + 28)
    if (zip.toString('utf8', at + 46, at + 46 + length) === name) {
      const start = zip.readUInt32LE(at + 42) + 30 + length
      return inflateRawSync(zip.subarray(start, start + zip.readUInt32LE(at + 20))).toString()
    }
    at += 46 + length
  }
  throw new Error(`Không có ${name}`)
}

const importInto = (body: object) =>
  shop.ok('POST', `/v1/tables/${shop.orders.id}/import`, body as Record<string, unknown>)
const rowOf = async (code: string) =>
  (
    await shop.query(shop.orders.id, {
      filter: { conditions: [{ field: 'Mã đơn', op: 'is', value: code }] },
    })
  ).items[0]?.fields

describe('số tự tăng', () => {
  it('đánh số theo thứ tự tạo, lọc, tìm và sắp xếp được, nhưng không ghi vào được', async () => {
    const { items } = await shop.query(shop.orders.id, { sorts: [{ field: 'Số phiếu' }] })
    expect(items.map(({ fields }) => fields['Số phiếu'])).toEqual(['PX-0100', 'PX-0101'])
    const by = { filter: { conditions: [{ field: 'Số phiếu', op: 'is', value: 'px-101' }] } }
    expect(await shop.names(by)).toEqual(['B & <C>'])
    expect(await shop.names({ search: 'PX-0100' })).toEqual(['=1+1'])
    const written = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/records`, {
      records: [{ 'Mã đơn': 'X', 'Số phiếu': 'PX-9' }],
    })
    expect(written.status).toBe(400)
  })
})

describe('xuất file', () => {
  it('Excel giữ số, tiền, ngày là số thật và chữ đặc biệt không làm hỏng file', async () => {
    const response = await download('xlsx', { sorts: [{ field: 'Số phiếu' }] })
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-disposition']).toContain('.xlsx')
    const sheet = unzip(response.rawPayload, 'xl/worksheets/sheet1.xml')
    expect(sheet).toContain('<v>1250000</v>')
    expect(sheet).toContain('<v>2.5</v>')
    expect(sheet).toContain('<v>46387</v>')
    expect(sheet).toContain('B &amp; &lt;C&gt;')
    expect(sheet).toContain('Đại lý Sáu, Tiệm Bảy')
    expect(sheet).toContain('PX-0100')
    expect(unzip(response.rawPayload, 'xl/workbook.xml')).toContain('name="Đơn hàng"')
  })

  it('CSV theo đúng bộ lọc và cột đã chọn, chữ giống công thức thì bị khóa lại', async () => {
    const all = await download('csv', { fields: ['Mã đơn', 'Hạn giao'] })
    expect(all.body).toBe(`\uFEFFMã đơn,Hạn giao\r\n'=1+1,2026-12-31\r\nB & <C>,\r\n`)
    const filter = { conditions: [{ field: 'Trạng thái', op: 'is', value: 'Đã giao' }] }
    const some = await download('csv', { fields: ['Mã đơn'], filter })
    expect(some.body).toBe('\uFEFFMã đơn\r\nB & <C>\r\n')
  })

  it('báo lỗi trước khi gửi file, và không cho người không xem được bảng', async () => {
    expect((await download('csv', { sorts: [{ field: 'Không có' }] })).statusCode).toBe(400)
    expect((await download('pdf')).statusCode).toBe(400)
    const outsider = await h.createUser('member')
    expect((await download('csv', {}, outsider.token)).statusCode).toBe(404)
  })
})

describe('nhập từ file', () => {
  it('ô sai thì bỏ qua và báo đúng dòng, các ô khác vẫn vào', async () => {
    const result = await importInto({
      records: [
        { 'Mã đơn': 'N-1', 'Giá trị': '12,5 triệu', Khách: 'Đại lý Sáu, Tiệm Bảy' },
        { 'Mã đơn': 'N-2', 'Giá trị': 'nhiều', Khách: 'Ai đó', 'Số lượng': 3 },
      ],
    })
    expect(result).toMatchObject({ created: 2, updated: 0, skipped: 2 })
    expect(result.issues.map(({ row, field }: Record<string, unknown>) => [row, field])).toEqual([
      [1, 'Giá trị'],
      [1, 'Khách'],
    ])
    expect(await rowOf('N-1')).toMatchObject({
      'Giá trị': 12_500_000,
      Khách: [{ title: 'Đại lý Sáu' }, { title: 'Tiệm Bảy' }],
    })
    expect(await rowOf('N-2')).toMatchObject({ 'Số lượng': 3 })
  })

  it('có cột khóa thì sửa dòng trùng, ô sai không xóa giá trị cũ, dòng không khóa thì thêm', async () => {
    const result = await importInto({
      keyField: 'Mã đơn',
      records: [
        { 'Mã đơn': 'N-1', 'Số lượng': 7, Khách: 'Ai đó' },
        { 'Mã đơn': 'N-9', 'Số lượng': 1 },
        { 'Mã đơn': 'N-9', 'Số lượng': 2 },
        { 'Số lượng': 5 },
      ],
    })
    expect(result).toMatchObject({ created: 2, updated: 1, skipped: 1 })
    expect(await rowOf('N-1')).toMatchObject({
      'Số lượng': 7,
      Khách: [{ title: 'Đại lý Sáu' }, { title: 'Tiệm Bảy' }],
    })
    expect(await rowOf('N-9')).toMatchObject({ 'Số lượng': 2 })
  })

  it('tìm dòng để sửa bằng số tự tăng', async () => {
    const records = [{ 'Số phiếu': 'PX-0101', 'Số lượng': 44 }]
    const result = await importInto({ keyField: 'Số phiếu', records })
    expect(result).toMatchObject({ created: 0, updated: 1, skipped: 0 })
    expect(await rowOf('B & <C>')).toMatchObject({ 'Số lượng': 44 })
  })
})
