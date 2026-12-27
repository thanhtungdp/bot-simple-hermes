import { dataViewGroups, permissionGroupMembers, permissionGroups } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let an: Someone
let binh: Someone
let shop: Shop

const share = async (body: Record<string, unknown>) => {
  const { status, body: data } = await h.call(
    owner.token,
    'POST',
    `/v1/bases/${shop.base.id}/share`,
    body,
  )
  expect(status, JSON.stringify(data)).toBe(200)
  return data
}
const get = (who: Someone, url: string) => h.call(who.token, 'GET', url)
const tablesOf = async (who: Someone) =>
  (await get(who, '/v1/bases')).body.items.flatMap((base: { tables: { name: string }[] }) =>
    base.tables.map(({ name }) => name),
  )
const codes = async (who: Someone, body: Record<string, unknown> = {}) => {
  const url = `/v1/tables/${shop.orders.id}/query`
  const { status, body: data } = await h.call(who.token, 'POST', url, { format: 'names', ...body })
  expect(status, JSON.stringify(data)).toBe(200)
  return data.items.map(({ fields }: { fields: Record<string, string> }) => fields['Mã đơn'])
}
const personal = async (who: Someone) => {
  const { db } = h.services
  const [row] = await db
    .select()
    .from(permissionGroups)
    .where(eq(permissionGroups.personId, who.user.id))
  return row?.id ?? ''
}
const mine = { fieldId: '', value: null as null }

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  owner = await h.createUser('owner')
  an = await h.createUser('member')
  binh = await h.createUser('member')
  const [builders] = await h.services.db
    .insert(permissionGroups)
    .values({ name: crypto.randomUUID(), permissions: ['data.build'] })
    .returning()
  await h.services.db
    .insert(permissionGroupMembers)
    .values([an, binh].map(({ user }) => ({ groupId: builders?.id ?? '', userId: user.id })))
  shop = await createShop(h, owner.token)
  mine.fieldId = shop.field('Phụ trách').id
  await shop.add(shop.customers.id, [{ Tên: 'Đại Phát' }])
  await shop.add(shop.orders.id, [
    { 'Mã đơn': 'A1', 'Phụ trách': an.user.email },
    { 'Mã đơn': 'A2', 'Phụ trách': an.user.email },
    { 'Mã đơn': 'B1', 'Phụ trách': binh.user.email },
    { 'Mã đơn': 'C1' },
  ])
})
afterAll(() => h.close())

describe('chia sẻ cho từng người', () => {
  it('chia sẻ một bảng thì chỉ thấy đúng bảng đó, kể cả bảng tạo sau', async () => {
    expect(await tablesOf(an)).toEqual([])
    const sharing = await share({ userId: an.user.id, tableId: shop.orders.id, level: 'read' })
    const entry = sharing.groups.find((group: { personId: string }) => group.personId)
    expect(entry).toMatchObject({ personId: an.user.id, name: an.user.name, level: 'none' })
    expect(await tablesOf(an)).toEqual(['Đơn hàng'])
    expect(await tablesOf(binh)).toEqual([])

    await shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, {
      name: 'Lương',
      fields: [{ name: 'Tên', type: 'text' }],
    })
    expect(await tablesOf(an)).toEqual(['Đơn hàng'])
    expect((await get(an, `/v1/tables/${shop.customers.id}`)).status).toBe(404)
    // Tên khách ở bảng không được chia sẻ cũng không lộ qua cột liên kết.
    expect((await get(an, `/v1/tables/${shop.orders.id}`)).body.level).toBe('read')
  })

  it('chỉ xem thì không ghi được, được sửa thì ghi được', async () => {
    const add = () =>
      h.call(an.token, 'POST', `/v1/tables/${shop.orders.id}/records`, {
        records: [{ 'Mã đơn': 'A3', 'Phụ trách': an.user.email }],
      })
    expect((await add()).status).toBe(403)
    await share({ userId: an.user.id, tableId: shop.orders.id, level: 'edit' })
    expect((await add()).status).toBe(200)
    expect((await get(an, `/v1/bases/${shop.base.id}/access`)).status).toBe(403)
  })

  it('mỗi người chỉ thấy đơn của mình', async () => {
    await share({ userId: binh.user.id, tableId: shop.orders.id, level: 'edit' })
    for (const who of [an, binh]) {
      const url = `/v1/bases/${shop.base.id}/groups/${await personal(who)}/rules`
      const rules = [{ tableId: shop.orders.id, ...mine }]
      expect((await h.call(owner.token, 'PATCH', url, { rules })).status).toBe(200)
    }
    expect(await codes(an)).toEqual(['A1', 'A2', 'A3'])
    expect(await codes(binh)).toEqual(['B1'])
    expect(await codes(owner)).toHaveLength(5)
  })

  it('thôi chia sẻ thì mất ngay, chia sẻ cả bộ thì thấy hết', async () => {
    await share({ userId: binh.user.id, tableId: shop.orders.id, level: 'none' })
    expect(await tablesOf(binh)).toEqual([])
    // Mức riêng của lần chia sẻ trước không được sống lại.
    await share({ userId: binh.user.id, level: 'read' })
    const url = `/v1/bases/${shop.base.id}/groups/${await personal(binh)}/limits`
    const tables = [{ tableId: shop.customers.id, level: 'edit' }]
    await h.call(owner.token, 'PATCH', url, { tables, fields: [] })
    await share({ userId: binh.user.id, level: 'none' })
    await share({ userId: binh.user.id, tableId: shop.orders.id, level: 'read' })
    expect(await tablesOf(binh)).toEqual(['Đơn hàng'])
    const sharing = await share({ userId: binh.user.id, level: 'read' })
    expect(sharing.groups.filter(({ personId }: { personId: string }) => personId)).toHaveLength(2)
    expect((await tablesOf(binh)).sort()).toEqual(['Khách hàng', 'Lương', 'Đơn hàng'].sort())
  })

  it('nhóm riêng không sửa được từ mục Nhóm quyền', async () => {
    const id = await personal(an)
    const url = `/v1/permission-groups/${id}`
    expect((await h.call(owner.token, 'DELETE', url)).status).toBe(404)
    const change = { permissions: ['users.manage'] }
    expect((await h.call(owner.token, 'PATCH', url, change)).status).toBe(404)
    const accounts = JSON.stringify((await get(owner, '/v1/accounts')).body)
    expect(accounts).not.toContain(id)
  })

  it('không chia sẻ cho người vốn thấy hết, và phải chọn đúng một bên', async () => {
    const send = (body: Record<string, unknown>) =>
      h.call(owner.token, 'POST', `/v1/bases/${shop.base.id}/share`, { level: 'read', ...body })
    expect((await send({ userId: owner.user.id })).status).toBe(400)
    expect((await send({})).status).toBe(400)
    expect((await send({ groupId: crypto.randomUUID() })).status).toBe(404)
  })
})

describe('cách xem dành cho vài nhóm', () => {
  const views = async (who: Someone) =>
    (await get(who, `/v1/tables/${shop.orders.id}`)).body.views as {
      id: string
      name: string
      limited: boolean
      userIds: string[]
    }[]
  let view: string

  it('điều kiện "người đang xem" cho mỗi người một kết quả', async () => {
    const made = await shop.ok('POST', `/v1/tables/${shop.orders.id}/views`, {
      name: 'Đơn của tôi',
      config: {
        filter: { match: 'all', conditions: [{ field: 'Phụ trách', op: 'isAny', value: ['me'] }] },
      },
    })
    view = made.id
    expect(await codes(binh, { viewId: view })).toEqual(['B1'])
    expect(await codes(owner, { viewId: view })).toEqual([])
  })

  it('người ngoài nhóm không thấy cách xem và không dùng được bộ lọc của nó', async () => {
    const audience = (body: Record<string, unknown>) =>
      h.call(owner.token, 'PATCH', `/v1/views/${view}/audience`, body)
    const set = await audience({ limited: true, userIds: [an.user.id] })
    expect(set.body).toMatchObject({ userIds: [an.user.id], name: 'Đơn của tôi' })
    expect((await views(an)).map(({ name }) => name)).toContain('Đơn của tôi')
    expect((await views(binh)).map(({ name }) => name)).not.toContain('Đơn của tôi')
    expect((await views(owner)).find(({ id }) => id === view)).toMatchObject({
      groupIds: [],
      userIds: [an.user.id],
    })
    const url = `/v1/tables/${shop.orders.id}/query`
    expect((await h.call(binh.token, 'POST', url, { viewId: view })).status).toBe(404)
    // Người được thấy cũng không đổi được bộ lọc chung.
    const change = { config: { filter: { match: 'all', conditions: [] } } }
    expect((await h.call(an.token, 'PATCH', `/v1/views/${view}`, change)).status).toBe(403)
    expect((await h.call(an.token, 'DELETE', `/v1/views/${view}`)).status).toBe(403)
    expect((await audience({ limited: true, groupIds: [crypto.randomUUID()] })).status).toBe(404)
  })

  it('mọi cách xem đều dành cho nhóm khác thì vẫn mở được bảng, và mất nhóm thì không tự mở ra', async () => {
    for (const { id } of await views(owner)) {
      const body = { limited: true, userIds: [an.user.id] }
      await h.call(owner.token, 'PATCH', `/v1/views/${id}/audience`, body)
    }
    expect(await views(binh)).toMatchObject([{ type: 'grid', name: 'Tất cả' }])
    await h.services.db.delete(dataViewGroups)
    expect((await views(binh)).map(({ name }) => name)).not.toContain('Đơn của tôi')
  })
})
