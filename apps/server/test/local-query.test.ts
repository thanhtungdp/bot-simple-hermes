import type { Condition, RecordGroups, Table, TableRecord, WholePage } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { groupLocally } from '../../../packages/chat-core/src/tables/local-groups'
import {
  askLocally,
  type Question,
  sumOf,
} from '../../../packages/chat-core/src/tables/local-query'
import { createHarness, type Harness } from './harness'
import { createShop, type Shop } from './tables-kit'

/** Bảng nhỏ được lọc ngay trên máy người dùng. Kết quả phải giống hệt máy chủ, nên hỏi cả hai bên. */
let h: Harness
let shop: Shop
let me: string
let orders: Table
let customers: Table
let whole: WholePage
const today = '2026-12-27'

const pick = <T>(items: readonly T[], at: number) => items[at % items.length] as T
const PEOPLE = [
  'Ánh',
  'anh',
  'Ăn',
  'Ân',
  'Bình',
  'Đặng',
  'Dũng',
  'đào',
  'Zoé',
  'Ý',
  'Y',
  '(Lẻ)',
  '12',
]
const THINGS = ['Kho', 'kho lạnh', 'Xưởng', 'cửa-hàng', '100%', 'a_b', 'Đại lý']
const DAYS = ['2026-12-01', '2026-12-26', '2026-12-27', '2026-12-31', '2027-01-02', '2027-01-03']

const ask = async (table: Table, question: Question) => {
  const { items } = (await shop.ok('POST', `/v1/tables/${table.id}/query`, {
    ...question,
    limit: 200,
  })) as { items: TableRecord[] }
  return items.map(({ id }) => id)
}
const read = (table: Table, body: object = {}) =>
  shop.ok('POST', `/v1/tables/${table.id}/whole`, { ...body }) as Promise<WholePage>
const asker = () => ({
  table: orders,
  viewer: me,
  tableOf: (id: string) => (id === customers.id ? customers : orders),
  compare: new Intl.Collator('vi').compare,
})
const local = (question: Question) =>
  askLocally(whole.items, question, asker())?.map(({ id }) => id)

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '9000' })
  const { user, token } = await h.createUser()
  me = user.id
  shop = await createShop(h, token)
  const names = PEOPLE.flatMap((name, i) => [
    `${name} ${pick(THINGS, i)}`,
    `${pick(THINGS, i)} ${name}`,
  ])
  await shop.add(
    shop.customers.id,
    names.map((name) => ({ Tên: name })),
  )
  await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
    name: 'Số',
    type: 'auto',
    auto: { prefix: 'DH-', digits: 4, start: 5 },
  })
  await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
    name: 'Thành tiền',
    type: 'formula',
    formula: '{Giá trị} * {Số lượng}',
  })
  await shop.ok('POST', `/v1/tables/${shop.customers.id}/fields`, {
    name: 'Tổng mua',
    type: 'formula',
    formula: 'SUM({Đơn hàng.Giá trị})',
  })
  await shop.add(
    shop.orders.id,
    Array.from({ length: 150 }, (_, i) => ({
      ...(i % 11 && { 'Mã đơn': `${pick(PEOPLE, i * 7)} ${pick(THINGS, i * 3)} ${i % 9}` }),
      ...(i % 3 && { Khách: [pick(names, i)] }),
      ...(i % 5 && { 'Giá trị': (i % 40) * 1000.5 }),
      ...(i % 4 && { 'Số lượng': i % 7 === 0 ? 0.1 * i : i % 13 }),
      ...(i % 6 && { 'Trạng thái': pick(['Mới', 'Đang giao', 'Đã giao'], i) }),
      ...(i % 7 && { 'Hạn giao': pick(DAYS, i) }),
      ...(i % 8 === 0 && { 'Phụ trách': user.email }),
      'Đã xuất hóa đơn': i % 2 === 0,
    })),
  )
  orders = (await shop.ok('GET', `/v1/tables/${shop.orders.id}`)) as Table
  customers = (await shop.ok('GET', `/v1/tables/${shop.customers.id}`)) as Table
  whole = await read(orders)
})
afterAll(() => h.close())

const linksIn = (cell: unknown) => (Array.isArray(cell) ? cell : []) as { id: string }[]
const idOf = (name: string) => orders.fields.find((field) => field.name === name)?.id ?? ''

describe('hỏi trên máy và hỏi máy chủ', () => {
  it('tải trọn bảng ra đúng những dòng như khi tải từng trang', async () => {
    const { items } = (await shop.ok('POST', `/v1/tables/${orders.id}/query`, { limit: 200 })) as {
      items: TableRecord[]
    }
    expect(whole).toMatchObject({ kind: 'part', next: null, watch: [customers.id] })
    expect(whole.items).toEqual(items)
  })

  it('mọi điều kiện lọc cho cùng kết quả', async () => {
    const choices = orders.fields.find(({ name }) => name === 'Trạng thái')?.choices ?? []
    const linked = whole.items.flatMap(({ fields }) => linksIn(fields[idOf('Khách')]))
    const cases: [string, string, unknown?][] = [
      ...orders.fields
        .filter(({ type }) => !['auto', 'check'].includes(type))
        .flatMap(({ name }): [string, string][] => [
          [name, 'empty'],
          [name, 'notEmpty'],
        ]),
      ['Mã đơn', 'contains', 'DAO'],
      ['Mã đơn', 'contains', '%'],
      ['Mã đơn', 'notContains', 'kho l'],
      ['Mã đơn', 'is', String(whole.items[4]?.fields[idOf('Mã đơn')])],
      ['Mã đơn', 'isNot', String(whole.items[4]?.fields[idOf('Mã đơn')])],
      ['Giá trị', 'gt', 9000],
      ['Giá trị', 'lte', 1000.5],
      ['Giá trị', 'is', 2001],
      ['Số lượng', 'isNot', 5],
      ['Số lượng', 'gte', 0.7],
      ['Thành tiền', 'lt', 5000],
      ['Hạn giao', 'overdue'],
      ['Hạn giao', 'today'],
      ['Hạn giao', 'next7'],
      ['Hạn giao', 'thisMonth'],
      ['Hạn giao', 'gte', '2026-12-31'],
      ['Trạng thái', 'is', choices[0]?.id],
      ['Trạng thái', 'isNot', choices[2]?.id],
      ['Trạng thái', 'isAny', [choices[0]?.id, choices[1]?.id]],
      ['Trạng thái', 'isNone', [choices[0]?.id, choices[1]?.id]],
      ['Phụ trách', 'is', 'me'],
      ['Phụ trách', 'isNot', 'me'],
      ['Đã xuất hóa đơn', 'is', true],
      ['Đã xuất hóa đơn', 'isNot', true],
      ['Khách', 'is', linked[0]?.id],
      ['Khách', 'isAny', [linked[1]?.id, linked[2]?.id]],
      ['Số', 'is', 'DH-0012'],
      ['Số', 'gt', '100'],
    ]
    const conditions = cases.map(([name, op, value]) => ({ field: idOf(name), op, value }))
    const questions = [
      ...conditions.map((item) => ({ filter: { match: 'all', conditions: [item] } })),
      ...conditions.map((item, i) => ({
        filter: { match: i % 2 ? 'any' : 'all', conditions: [item, pick(conditions, i * 5 + 3)] },
        also: i % 3 ? [] : [pick(conditions, i + 9)],
      })),
    ].map((item) => ({ ...item, today }) as Question)
    for (const question of questions) {
      const mine = local(question)
      expect(mine, JSON.stringify(question)).toBeDefined()
      expect(mine, JSON.stringify(question)).toEqual(await ask(orders, question))
    }
  })

  it('sắp xếp cho cùng thứ tự, kể cả chữ tiếng Việt', async () => {
    const names = ['Mã đơn', 'Giá trị', 'Số lượng', 'Trạng thái', 'Hạn giao', 'Đã xuất hóa đơn']
    names.push('Số', 'Thành tiền', 'Khách')
    for (const [i, name] of names.entries()) {
      for (const desc of [false, true]) {
        const second = { field: idOf(pick(names, i + 3)), desc: !desc }
        for (const sorts of [
          [{ field: idOf(name), desc }],
          [{ field: idOf(name), desc }, second],
        ]) {
          expect(local({ sorts, today }), name).toEqual(await ask(orders, { sorts, today }))
        }
      }
    }
  })

  it('gom nhóm nhiều tầng ra cùng một cây, và khớp với thứ tự các dòng', async () => {
    const cases = [
      ['Trạng thái'],
      ['Trạng thái', 'Hạn giao'],
      ['Khách', 'Trạng thái'],
      ['Đã xuất hóa đơn', 'Trạng thái', 'Hạn giao'],
      ['Số lượng', 'Đã xuất hóa đơn'],
      ['Mã đơn'],
    ]
    const measures = [idOf('Giá trị')]
    for (const names of cases) {
      for (const desc of [false, true]) {
        const groups = names.map((name, i) => ({ field: idOf(name), desc: i % 2 ? !desc : desc }))
        const url = `/v1/tables/${orders.id}/groups`
        const theirs = (await shop.ok('POST', url, { groups, measures, today })) as RecordGroups
        const rows = askLocally(whole.items, { sorts: groups, today }, asker()) ?? []
        const mine = groupLocally(rows, groups, measures, orders.fields)
        expect(theirs.levels).toBe(names.length)
        expect(mine?.groups, names.join()).toEqual(theirs.groups)
        expect(theirs.groups.reduce((sum, { count }) => sum + count, 0)).toBe(150)
      }
    }
  })

  it('đọc riêng trong một nhóm ra đúng đoạn của cả danh sách', async () => {
    const groups = ['Trạng thái', 'Hạn giao'].map((name) => ({ field: idOf(name), desc: false }))
    const all = await ask(orders, { sorts: groups, today })
    const url = `/v1/tables/${orders.id}/groups`
    const tree = (await shop.ok('POST', url, { groups, today })) as RecordGroups
    expect(tree.exact).toBe(true)
    let first = 0
    for (const { keys, count } of tree.groups) {
      const also = keys.map((key, i) => {
        const field = groups[i]?.field ?? ''
        return key === null ? { field, op: 'empty' } : { field, op: 'is', value: key }
      }) as Condition[]
      expect(await ask(orders, { also, sorts: [], today })).toEqual(all.slice(first, first + count))
      first += count
    }
  })

  it('ô tìm cho cùng kết quả, gồm tên dòng được liên kết', async () => {
    const words = [
      'anh',
      'ÁNH kho',
      'dao',
      '100%',
      'a_b',
      'lạnh dung',
      'DH-12',
      '12',
      '2001',
      'xyz',
    ]
    for (const search of words) {
      expect(local({ search, today }), search).toEqual(await ask(orders, { search, today }))
    }
  })

  it('tổng giống máy chủ', async () => {
    const fields = ['Giá trị', 'Số lượng', 'Thành tiền'].map(idOf)
    const { total } = (await shop.ok('POST', `/v1/tables/${orders.id}/summary`, {
      measures: fields.map((field) => ({ field, fn: 'sum' })),
    })) as { total: { values: number[] } }
    expect(fields.map((id) => sumOf(whole.items, id))).toEqual(total.values)
  })

  it('không chắc giống thì để máy chủ trả lời', () => {
    const { compare: _compare, ...phone } = asker()
    const byName = { sorts: [{ field: idOf('Mã đơn'), desc: false }], today }
    expect(askLocally(whole.items, byName, phone)).toBeUndefined()
    expect(local({ sorts: [{ field: idOf('Phụ trách'), desc: false }], today })).toBeUndefined()
    const typed = { field: idOf('Giá trị'), op: 'gt' as const, value: '1 triệu' }
    expect(local({ filter: { match: 'all', conditions: [typed] }, today })).toBeUndefined()
  })
})

describe('chỉ lấy phần đã đổi', () => {
  const apply = (rows: readonly TableRecord[], { items, gone }: WholePage) => {
    const byId = new Map(rows.map((row) => [row.id, row]))
    for (const item of items) byId.set(item.id, item)
    for (const id of gone) byId.delete(id)
    return [...byId.values()].sort((a, b) => a.seq - b.seq)
  }
  /** Bản đang giữ cộng phần đã đổi phải bằng bản tải lại từ đầu. */
  const follow = async (table: Table, change: () => Promise<unknown>) => {
    const before = await read(table)
    await change()
    const next = await read(table, { since: before.mark })
    expect(apply(before.items, next)).toEqual((await read(table)).items)
    return next
  }
  const patch = (table: Table, id: string | undefined, fields: object) =>
    shop.ok('PATCH', `/v1/tables/${table.id}/records`, { records: [{ id, fields }] })

  it('không đổi gì thì không gửi dòng nào', async () => {
    expect(await follow(orders, async () => {})).toMatchObject({ kind: 'changes', items: [] })
  })

  it('sửa, thêm, xóa dòng của chính bảng', async () => {
    const next = await follow(orders, async () => {
      await patch(orders, whole.items[3]?.id, { 'Số lượng': 77 })
      await shop.add(orders.id, [{ 'Mã đơn': 'Mới tinh' }])
      await shop.ok('POST', `/v1/tables/${orders.id}/records/delete`, {
        ids: [whole.items[5]?.id],
      })
    })
    expect(next.kind).toBe('changes')
    expect(next.items).toHaveLength(2)
    expect(next.gone).toEqual([whole.items[5]?.id])
  })

  it('đổi tên khách thì các đơn của khách đó đổi theo', async () => {
    const [link] = linksIn(whole.items[1]?.fields[idOf('Khách')])
    const next = await follow(orders, () => patch(customers, link?.id, { Tên: 'Tên khác' }))
    expect(next.kind).toBe('changes')
    expect(next.items.length).toBeGreaterThan(1)
  })

  it('đơn chuyển sang khách khác thì tổng của cả hai khách đều đổi', async () => {
    const order = whole.items.find(
      ({ fields }) => fields[idOf('Khách')] && Number(fields[idOf('Giá trị')]) > 0,
    )
    const [from] = linksIn(order?.fields[idOf('Khách')])
    const to = (await read(customers)).items.find(({ id }) => id !== from?.id)
    const next = await follow(customers, () => patch(orders, order?.id, { Khách: [to?.id] }))
    expect(next.kind).toBe('changes')
    const ids = next.items.map(({ id }) => id)
    expect(ids).toContain(from?.id)
    expect(ids).toContain(to?.id)
  })

  it('đổi cột thì tải lại, gắn nhãn Mật thì không cho giữ', async () => {
    const { mark } = await read(orders)
    await shop.ok('PATCH', `/v1/fields/${idOf('Số lượng')}`, { name: 'SL' })
    expect((await read(orders, { since: mark })).kind).toBe('part')
    await shop.ok('PATCH', `/v1/tables/${orders.id}/labels`, { table: 'secret' })
    expect(await read(orders)).toMatchObject({ kind: 'no', items: [] })
  })

  it('bảng quá lớn thì không giữ', async () => {
    expect((await read(customers, { most: 5 })).kind).toBe('no')
  })
})
