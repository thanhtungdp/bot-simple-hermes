import type { Field } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'

let h: Harness
let shop: Shop
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  shop = await createShop(h, (await h.createUser()).token)
  await shop.add(shop.orders.id, [{ 'Mã đơn': 'A', 'Giá trị': 1000, 'Số lượng': 2 }])
})
afterAll(() => h.close())

const field = (body: Record<string, unknown>): Promise<Field> =>
  shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, body)
const formula = (name: string, text: string, more = {}) =>
  field({ name, type: 'formula', formula: text, ...more })
const update = (id: string, body: Record<string, unknown>): Promise<Field> =>
  shop.ok('PATCH', `/v1/fields/${id}`, body)

describe('đơn vị của cột tiền', () => {
  it('không nói rõ thì là VND, chọn được đơn vị khác và đổi sau này', async () => {
    expect(shop.orders.fields.find(({ name }) => name === 'Giá trị')?.currency).toBe('VND')
    const made = await field({ name: 'Giá USD', type: 'money', currency: 'USD' })
    expect(made.currency).toBe('USD')
    expect((await update(made.id, { currency: 'EUR' })).currency).toBe('EUR')
    expect((await update(made.id, { currency: 'USD' })).currency).toBe('USD')
  })

  it('giữ đủ ba số lẻ của đơn vị như KWD', async () => {
    await field({ name: 'Giá KWD', type: 'money', currency: 'KWD' })
    const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'K', 'Giá KWD': 1.255 }])
    expect(row?.fields['Giá KWD']).toBe(1.255)
  })

  it('công thức mang theo đơn vị của cột tiền', async () => {
    expect((await formula('Tiền', '{Giá USD} * {Số lượng}')).currency).toBe('USD')
    expect((await formula('Lớn hơn', 'MAX({Tiền}, 0)')).currency).toBe('USD')
    expect((await formula('Số thường', '{Số lượng} + 1')).currency).toBeNull()
  })

  it('trộn hai đơn vị thì không gán đơn vị nào, trừ khi người dùng tự chọn', async () => {
    const mixed = await formula('Trộn', '{Giá USD} * 25000 + {Giá trị}')
    expect(mixed.formula?.result).toBe('money')
    expect(mixed.currency).toBeNull()
    expect((await update(mixed.id, { currency: 'VND' })).currency).toBe('VND')
    expect((await formula('Tiếp', '{Trộn} * 2')).currency).toBe('VND')
    expect((await update(mixed.id, { currency: null })).currency).toBeNull()
  })

  it('đổi cột tiền sang chữ rồi đổi lại vẫn đúng số', async () => {
    const made = await field({ name: 'Đổi', type: 'money', currency: 'USD' })
    await shop.add(shop.orders.id, [{ 'Mã đơn': 'D', Đổi: 1250.5 }])
    const read = async () =>
      (await shop.query(shop.orders.id, { search: 'D' })).items.find(
        ({ fields }) => fields['Mã đơn'] === 'D',
      )?.fields.Đổi
    await update(made.id, { type: 'text' })
    expect(await read()).toBe('1.250,50 $')
    const back = await update(made.id, { type: 'money', currency: 'USD' })
    expect(back.currency).toBe('USD')
    expect(await read()).toBe(1250.5)
  })
})
