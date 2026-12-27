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
  await shop.add(shop.customers.id, [{ Tên: 'Ánh Dương' }, { Tên: 'Đại Phát' }])
  await shop.add(shop.orders.id, [
    { 'Mã đơn': 'DH-1', Khách: ['Ánh Dương', 'Đại Phát'] },
    { 'Mã đơn': 'DH-2', Khách: 'Ánh Dương' },
  ])
})
afterAll(() => h.close())

const setSingle = (single: boolean) =>
  h.call(token, 'PATCH', `/v1/fields/${shop.field('Khách').id}`, { single })
const order = async (code: string) =>
  (await shop.query(shop.orders.id)).items.find(({ fields }) => fields['Mã đơn'] === code)
const add = (records: Record<string, unknown>[]) =>
  h.call(token, 'POST', `/v1/tables/${shop.orders.id}/records`, { records, format: 'names' })

describe('cột liên kết chỉ chọn một', () => {
  it('còn dòng chọn nhiều thì không khóa được và nói rõ dòng nào', async () => {
    const refused = await setSingle(true)
    expect(refused.status).toBe(400)
    expect(JSON.stringify(refused.body)).toContain('Có 1 dòng')
    expect(JSON.stringify(refused.body)).toContain('DH-1')
    expect((await order('DH-1'))?.fields.Khách).toHaveLength(2)
  })

  it('khóa rồi thì thêm, sửa và nhập file đều không chọn được hai dòng', async () => {
    const id = (await order('DH-1'))?.id
    const edit = (Khách: unknown) =>
      h.call(token, 'PATCH', `/v1/tables/${shop.orders.id}/records`, {
        records: [{ id, fields: { Khách } }],
      })
    expect((await edit('Đại Phát')).status).toBe(200)
    const locked = await setSingle(true)
    expect(locked.body).toMatchObject({ single: true, linkTableId: shop.customers.id })

    const both = await add([{ 'Mã đơn': 'DH-3', Khách: 'Ánh Dương, Đại Phát' }])
    expect(both.status).toBe(400)
    expect(JSON.stringify(both.body)).toContain('chỉ chọn được một dòng')
    expect((await edit(['Ánh Dương', 'Đại Phát'])).status).toBe(400)
    // Cùng một dòng ghi hai lần thì vẫn là một.
    expect((await edit(['Ánh Dương', 'Ánh Dương'])).status).toBe(200)
    expect((await add([{ 'Mã đơn': 'DH-4', Khách: 'Đại Phát' }])).status).toBe(200)

    const file = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/import`, {
      records: [{ 'Mã đơn': 'DH-6', Khách: 'Ánh Dương, Đại Phát' }],
    })
    expect(file.body).toMatchObject({ created: 1, skipped: 1, issues: [{ field: 'Khách' }] })
  })

  it('đổi tên cột không làm mất khóa, tắt khóa thì chọn nhiều lại được', async () => {
    const path = `/v1/fields/${shop.field('Khách').id}`
    const renamed = await h.call(token, 'PATCH', path, { name: 'Khách' })
    expect(renamed.body).toMatchObject({ single: true })
    expect((await setSingle(false)).body).toMatchObject({ single: false })
    expect((await add([{ 'Mã đơn': 'DH-5', Khách: ['Ánh Dương', 'Đại Phát'] }])).status).toBe(200)
  })
})

describe('ô nối tới rất nhiều dòng', () => {
  it('nối 191 dòng khi tạo và khi sửa, quá 500 thì báo', async () => {
    const names = Array.from({ length: 501 }, (_, index) => ({ Tên: `Khách số ${index + 1}` }))
    const added = [
      ...(await shop.add(shop.customers.id, names.slice(0, 300))),
      ...(await shop.add(shop.customers.id, names.slice(300))),
    ].map(({ id }) => id)
    const link = shop.orders.fields.find(({ type }) => type === 'link')
    const campaign = await shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, {
      name: 'Chiến dịch',
      fields: [
        { name: 'Tên', type: 'text' },
        { name: 'Khách', type: 'link', linkTableId: link?.linkTableId },
      ],
    })
    const [row] = await shop.add(campaign.id, [{ Tên: 'Tết', Khách: added.slice(0, 191) }])
    expect(row?.fields.Khách).toHaveLength(191)
    const update = (ids: string[]) =>
      h.call(token, 'PATCH', `/v1/tables/${campaign.id}/records`, {
        records: [{ id: row?.id, fields: { Khách: ids } }],
        format: 'names',
      })
    const wide = await update(added.slice(0, 500))
    expect(wide.status).toBe(200)
    expect(wide.body.items[0].fields.Khách.map(({ id }: { id: string }) => id)).toEqual(
      added.slice(0, 500),
    )
    expect((await update(added)).status).toBe(400)
  })
})
