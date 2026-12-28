import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'

let h: Harness
let token: string
let shop: Shop
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  const { user, token: key } = await h.createUser()
  token = key
  shop = await createShop(h, token)
  await shop.add(shop.customers.id, [
    { Tên: 'Công ty Ánh Dương', 'Điện thoại': '0901 234 567' },
    { Tên: 'Đại lý Sáu' },
  ])
  await shop.add(shop.orders.id, [
    {
      'Mã đơn': 'DH-1',
      Khách: 'Công ty Ánh Dương',
      'Giá trị': '92,5 triệu',
      'Số lượng': 12,
      'Trạng thái': 'mới',
      'Hạn giao': '01/12/2026',
      'Phụ trách': user.email,
    },
    { 'Mã đơn': 'DH-2', 'Giá trị': '1.200.000', 'Trạng thái': 'Đã giao', 'Hạn giao': '2026-12-01' },
    {
      'Mã đơn': 'DH-3',
      'Trạng thái': 'Đang giao',
      'Hạn giao': '2027-01-05',
      'Đã xuất hóa đơn': 'x',
    },
  ])
})
afterAll(() => h.close())

const where = (field: string, op: string, value?: unknown) => ({
  today: '2026-12-26',
  filter: { match: 'all', conditions: [{ field, op, value }] },
})

describe('dòng của bảng', () => {
  it('điều kiện thêm luôn phải đúng, dù bộ lọc chỉ cần khớp một', async () => {
    const filter = {
      match: 'any',
      conditions: [
        { field: 'Mã đơn', op: 'is', value: 'DH-1' },
        { field: 'Mã đơn', op: 'is', value: 'DH-2' },
      ],
    }
    const also = [{ field: 'Trạng thái', op: 'is', value: 'Đã giao' }]
    expect(await shop.names({ filter, also })).toEqual(['DH-2'])
  })

  it('hiểu cách viết thường ngày và trả về đúng kiểu', async () => {
    const { items } = await shop.query(shop.orders.id, { limit: 1 })
    expect(items[0]).toMatchObject({
      seq: 1,
      fields: {
        'Mã đơn': 'DH-1',
        Khách: [{ title: 'Công ty Ánh Dương' }],
        'Giá trị': 92_500_000,
        'Số lượng': 12,
        'Trạng thái': 'Mới',
        'Hạn giao': '2026-12-01',
        'Phụ trách': 'Anh Tùng',
        'Đã xuất hóa đơn': false,
      },
    })
  })

  it('một ô sai thì không ghi gì và nói rõ ô nào', async () => {
    const response = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/records`, {
      records: [{ 'Mã đơn': 'DH-9' }, { 'Mã đơn': 'DH-10', 'Giá trị': 'nhiều', Khách: 'Ai đó' }],
    })
    expect(response.status).toBe(400)
    expect(response.body.error.issues.map((i: { path: string }) => i.path)).toEqual([
      '1.Giá trị',
      '1.Khách',
    ])
    expect(await shop.names()).toEqual(['DH-1', 'DH-2', 'DH-3'])
  })

  it('lọc theo từng loại cột', async () => {
    expect(await shop.names(where('Trạng thái', 'isAny', ['Mới', 'dang giao']))).toEqual([
      'DH-1',
      'DH-3',
    ])
    expect(await shop.names(where('Trạng thái', 'isNot', 'Mới'))).toEqual(['DH-2', 'DH-3'])
    expect(await shop.names(where('Giá trị', 'gte', '2 triệu'))).toEqual(['DH-1'])
    expect(await shop.names(where('Giá trị', 'empty'))).toEqual(['DH-3'])
    expect(await shop.names(where('Hạn giao', 'overdue'))).toEqual(['DH-1'])
    expect(await shop.names(where('Hạn giao', 'thisMonth'))).toEqual(['DH-1', 'DH-2'])
    expect(await shop.names(where('Đã xuất hóa đơn', 'is', true))).toEqual(['DH-3'])
    expect(await shop.names(where('Khách', 'notEmpty'))).toEqual(['DH-1'])
    expect(await shop.names(where('Mã đơn', 'contains', 'dh-2'))).toEqual(['DH-2'])
    expect(await shop.names(where('Mã đơn', 'contains', '%'))).toEqual([])
    expect(
      await shop.names({
        filter: {
          match: 'any',
          conditions: [
            { field: 'Mã đơn', op: 'is', value: 'DH-1' },
            { field: 'Phụ trách', op: 'empty' },
          ],
        },
      }),
    ).toEqual(['DH-1', 'DH-2', 'DH-3'])
  })

  it('sắp xếp, ô trống luôn cuối; tìm không cần dấu', async () => {
    const by = (field: string, desc = false) => shop.names({ sorts: [{ field, desc }] })
    expect(await by('Giá trị')).toEqual(['DH-2', 'DH-1', 'DH-3'])
    expect(await by('Giá trị', true)).toEqual(['DH-1', 'DH-2', 'DH-3'])
    expect(await by('Trạng thái', true)).toEqual(['DH-2', 'DH-3', 'DH-1'])
    expect(await by('Phụ trách')).toEqual(['DH-1', 'DH-2', 'DH-3'])
    const { items } = await shop.query(shop.customers.id, { search: 'duong anh' })
    expect(items).toHaveLength(1)
    expect((await shop.query(shop.customers.id, { search: '234' })).items).toHaveLength(1)
  })

  it('chia trang không sót, không lặp', async () => {
    const seen: unknown[] = []
    let cursor: string | null = null
    do {
      const page = await shop.query(shop.orders.id, { limit: 2, cursor: cursor ?? undefined })
      seen.push(...page.items.map(({ fields }) => fields['Mã đơn']))
      cursor = page.nextCursor
    } while (cursor)
    expect(seen).toEqual(['DH-1', 'DH-2', 'DH-3'])
    expect(await shop.names({ offset: 1, limit: 1 })).toEqual(['DH-2'])
  })

  it('tính tổng và gom nhóm', async () => {
    const summary = await shop.ok('POST', `/v1/tables/${shop.orders.id}/summary`, {
      groupBy: 'Trạng thái',
      measures: [{ field: 'Giá trị', fn: 'sum' }],
    })
    expect(summary.total).toMatchObject({ count: 3, values: [93_700_000] })
    expect(summary.groups).toHaveLength(3)
    const months = await shop.ok('POST', `/v1/tables/${shop.orders.id}/summary`, {
      groupBy: 'Hạn giao',
      unit: 'month',
    })
    expect(months.groups[0]).toMatchObject({ key: '2026-12-01', count: 2 })
  })

  it('hai người sửa hai ô khác nhau thì giữ được cả hai, lịch sử ghi đủ', async () => {
    const [row] = (await shop.query(shop.orders.id, { search: 'DH-3' })).items
    const id = row?.id ?? ''
    const edit = (fields: Record<string, unknown>) =>
      shop.ok('PATCH', `/v1/tables/${shop.orders.id}/records`, { records: [{ id, fields }] })
    await Promise.all([edit({ 'Giá trị': '3tr' }), edit({ Khách: ['Đại lý Sáu'] })])
    const after = await shop.ok('GET', `/v1/tables/${shop.orders.id}/records/${id}?format=names`)
    expect(after.fields).toMatchObject({ 'Giá trị': 3_000_000, Khách: [{ title: 'Đại lý Sáu' }] })
    const { items } = await shop.ok('GET', `/v1/tables/${shop.orders.id}/records/${id}/history`)
    expect(items).toHaveLength(3)
    expect(items.flatMap((i: { changes: unknown[] }) => i.changes)).toEqual(
      expect.arrayContaining([
        { field: 'Giá trị', from: '', to: '3.000.000 ₫' },
        { field: 'Khách', from: '', to: 'Đại lý Sáu' },
      ]),
    )
    const [customer] = (await shop.query(shop.customers.id, { search: 'sau' })).items
    const related = await shop.ok(
      'GET',
      `/v1/tables/${shop.customers.id}/records/${customer?.id}/related`,
    )
    expect(related.groups[0]).toMatchObject({ tableName: 'Đơn hàng', items: [{ title: 'DH-3' }] })
    // Tìm theo tên khách ra cả đơn hàng nối tới khách đó.
    expect(await shop.names({ search: 'dai ly sau' })).toEqual(['DH-3'])
    await edit({ 'Giá trị': null, Khách: null })
  })

  it('đồng bộ theo khóa, chạy lại không tạo trùng', async () => {
    const send = (value: number) =>
      shop.ok('POST', `/v1/tables/${shop.orders.id}/upsert`, {
        keyField: 'Mã đơn',
        records: [
          { 'Mã đơn': 'SP-1', 'Giá trị': value },
          { 'Mã đơn': 'SP-2', 'Giá trị': value },
        ],
      })
    const both = await Promise.all([send(1), send(2)])
    expect(both.map(({ created }) => created).sort()).toEqual([0, 2])
    const { items } = await send(9)
    const ids = items.map(({ id }: { id: string }) => id)
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids })
    expect(await shop.names()).toEqual(['DH-1', 'DH-2', 'DH-3'])
  })

  it('xóa, thấy trong thùng rác, khôi phục', async () => {
    const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'Tạm' }])
    const ids = [row?.id]
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids })
    const trash = await shop.ok('GET', '/v1/data-trash')
    expect(trash.items).toContainEqual(
      expect.objectContaining({ kind: 'record', name: 'Tạm', place: 'Đơn hàng' }),
    )
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/restore`, { ids })
    expect(await shop.names()).toContain('Tạm')
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids })
  })
})
