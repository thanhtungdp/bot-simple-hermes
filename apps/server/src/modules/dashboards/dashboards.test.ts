import type { Widget, WidgetData } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'
import { addMonths, bucketsOf, rangeOf, unitOf } from './period'

const today = '2026-12-26'
let h: Harness
let shop: Shop
let path: string
let outsider: string

const preview = (widget: object, period = 'thisMonth'): Promise<WidgetData> =>
  shop.ok('POST', `${path}/preview`, {
    today,
    period,
    widget: { tableId: shop.orders.id, name: 'Thử', ...widget },
  })
const list = async (): Promise<Widget[]> => (await shop.ok('GET', path)).items
const sum = { field: 'Giá trị', fn: 'sum' }

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  const { token } = await h.createUser()
  outsider = (await h.createUser('member')).token
  shop = await createShop(h, token)
  path = `/v1/bases/${shop.base.id}/widgets`
  await shop.add(shop.customers.id, [{ Tên: 'Ánh Dương' }, { Tên: 'Sáu Hưng' }])
  const order = (code: string, value: number | null, day: string | null, more: object = {}) => ({
    'Mã đơn': code,
    'Giá trị': value,
    'Hạn giao': day,
    ...more,
  })
  await shop.add(shop.orders.id, [
    order('D1', 100, '2026-12-01', { Khách: 'Ánh Dương', 'Trạng thái': 'Mới' }),
    order('D2', 50, '2026-12-26', { Khách: ['Ánh Dương', 'Sáu Hưng'], 'Trạng thái': 'Mới' }),
    order('D3', 7, '2026-12-27', { 'Trạng thái': 'Đã giao' }),
    order('D4', 60, '2026-11-26', { Khách: 'Sáu Hưng', 'Trạng thái': 'Đã giao' }),
    order('D5', 900, '2026-11-27'),
    order('D6', null, '2205-01-01'),
  ])
})
afterAll(() => h.close())

describe('kỳ đang xem', () => {
  it('kỳ đang dở chỉ so với đúng ngần ấy ngày của kỳ trước', () => {
    expect(rangeOf('thisMonth', '2026-03-31')).toEqual({
      now: { from: '2026-03-01', to: '2026-03-31' },
      before: { from: '2026-02-01', to: '2026-02-28' },
    })
    expect(rangeOf('last30', today)?.before).toEqual({ from: '2026-10-28', to: '2026-11-26' })
    expect(rangeOf('lastMonth', '2026-01-09')?.now).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    })
    expect(rangeOf('last12', today)?.now.from).toBe('2026-01-01')
    expect(rangeOf('all', today)).toBeNull()
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28')
  })

  it('khoảng của biểu đồ không quá dày và không chỉ có một cột', () => {
    const year = { from: '2026-01-01', to: today }
    const month = { from: '2026-12-01', to: today }
    expect(unitOf('auto', month)).toBe('day')
    expect(unitOf('month', month)).toBe('day')
    expect(unitOf('month', year)).toBe('month')
    expect(unitOf('day', year)).toBe('month')
    expect(bucketsOf({ from: '2026-12-26', to: '2027-01-04' }, 'week')).toEqual([
      '2026-12-21',
      '2026-12-28',
      '2027-01-04',
    ])
  })
})

describe('số liệu của từng ô', () => {
  it('con số theo kỳ, kèm kỳ trước để so', async () => {
    const widget = { type: 'number', measure: sum, dateField: 'Hạn giao' }
    expect(await preview(widget)).toMatchObject({ value: 150, previous: 60, money: true })
    expect(await preview({ ...widget, measure: null })).toMatchObject({ value: 2, previous: 1 })
    // Không có cột ngày thì tính trên mọi dòng và không so với kỳ nào.
    const all = await preview({ type: 'number', measure: sum })
    expect(all).toMatchObject({ value: 1117, previous: null, from: null })
  })

  it('biểu đồ theo thời gian có đủ mọi khoảng, kể cả khoảng trống', async () => {
    const widget = { type: 'time', measure: sum, dateField: 'Hạn giao' }
    const days = await preview(widget)
    expect(days.unit).toBe('day')
    expect(days.points).toHaveLength(26)
    expect(days.points.at(0)).toMatchObject({ key: '2026-12-01', value: 100 })
    expect(days.points.at(1)).toMatchObject({ key: '2026-12-02', value: 0 })
    // Mọi thời gian: ngày gõ nhầm năm 2205 không kéo dài biểu đồ.
    const months = await preview(widget, 'all')
    expect(months.points.map(({ key, value }) => [key, value])).toEqual([
      ['2026-11-01', 960],
      ['2026-12-01', 157],
    ])
  })

  it('so các nhóm, kể cả theo dòng được liên kết', async () => {
    const byLink = await preview({ type: 'bar', measure: sum, by: 'Khách' }, 'all')
    expect(byLink.points.map(({ label, value }) => [label, value])).toEqual([
      ['', 907],
      ['Ánh Dương', 150],
      ['Sáu Hưng', 110],
    ])
    const byStatus = await preview({ type: 'bar', by: 'Trạng thái' }, 'all')
    expect(byStatus.points.map(({ label, value }) => [label, value])).toContainEqual(['Mới', 2])
  })

  it('danh sách xếp theo một cột, bỏ các ô trống', async () => {
    const low = await preview({ type: 'list', by: 'Giá trị', desc: false })
    expect(low.value).toBe(5)
    expect(low.rows.map(({ title, value }) => [title, value]).slice(0, 2)).toEqual([
      ['D3', 7],
      ['D2', 50],
    ])
  })

  it('đặt sai thì nói rõ vì sao', async () => {
    for (const [widget, reason] of [
      [{ type: 'time' }, /cột ngày/],
      [{ type: 'bar', by: 'Giá trị' }, /Giá trị không dùng được/],
      [{ type: 'number', measure: { field: 'Mã đơn', fn: 'sum' } }, /cần cột số/],
    ] as const) {
      await expect(preview(widget)).rejects.toThrow(reason)
    }
  })
})

describe('trang tổng quan', () => {
  it('tự dựng theo bảng đang có, gọi lại không nhân đôi', async () => {
    const { items } = await shop.ok('POST', `${path}/suggest`, {})
    const names = items.map(({ name }: Widget) => name)
    expect(names).toEqual(
      expect.arrayContaining(['Doanh số', 'Doanh số theo thời gian', 'Doanh số theo Khách']),
    )
    for (const { id } of items as Widget[]) {
      await shop.ok('POST', `/v1/widgets/${id}/data`, { today, period: 'last12' })
    }
    expect((await shop.ok('POST', `${path}/suggest`, {})).items).toHaveLength(items.length)
  })

  it('thêm, đổi chỗ, sửa một phần rồi xóa', async () => {
    const made: Widget = await shop.ok('POST', path, {
      tableId: shop.orders.id,
      name: 'Đơn lớn',
      type: 'list',
      by: 'Giá trị',
      desc: false,
    })
    expect((await list()).at(-1)?.id).toBe(made.id)
    await shop.ok('PATCH', `/v1/widgets/${made.id}`, { position: 0 })
    expect((await list())[0]?.id).toBe(made.id)
    const renamed = await shop.ok('PATCH', `/v1/widgets/${made.id}`, { name: 'Đơn nhỏ' })
    expect(renamed).toMatchObject({ name: 'Đơn nhỏ', desc: false, by: shop.field('Giá trị').id })
    await shop.ok('DELETE', `/v1/widgets/${made.id}`)
    expect((await list()).some(({ id }) => id === made.id)).toBe(false)
  })

  it('người không được xem bộ dữ liệu thì không thấy gì', async () => {
    const [first] = await list()
    const calls = [
      ['GET', path],
      ['POST', `/v1/widgets/${first?.id}/data`],
      ['DELETE', `/v1/widgets/${first?.id}`],
    ] as const
    for (const [method, url] of calls) {
      const { status } = await h.call(outsider, method, url, method === 'POST' ? {} : undefined)
      expect([403, 404]).toContain(status)
    }
  })

  it('cột đã xóa thì ô báo lại thay vì ra số sai', async () => {
    const field = await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
      name: 'Phí',
      type: 'money',
    })
    const made = await shop.ok('POST', path, {
      tableId: shop.orders.id,
      name: 'Phí',
      type: 'number',
      measure: { field: 'Phí', fn: 'sum' },
    })
    await shop.ok('DELETE', `/v1/fields/${field.id}`)
    await expect(shop.ok('POST', `/v1/widgets/${made.id}/data`, {})).rejects.toThrow(/đã bị xóa/)
  })
})
