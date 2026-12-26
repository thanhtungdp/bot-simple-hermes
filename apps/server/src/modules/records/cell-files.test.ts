import type { Field, FileInfo, TableRecord } from '@simple/contracts'
import { files } from '@simple/db'
import { eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'
import { removeUnsentFiles } from '../files'

const DAY = 86_400_000

let h: Harness
let token: string
let shop: Shop
let row: TableRecord
beforeAll(async () => {
  h = await createHarness({ MAX_FILE_MB: '1' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  for (const [name, type] of [
    ['Hợp đồng', 'file'],
    ['Ảnh bìa', 'image'],
    ['Ảnh giao hàng', 'images'],
  ]) {
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, { name, type })
  }
  const [first] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'DH-1' }, { 'Mã đơn': 'DH-2' }])
  if (first) row = first
})
afterAll(() => h.close())

const upload = async (name: string, mime = 'image/png', tableId = shop.orders.id, who = token) =>
  h.app.inject({
    method: 'POST',
    url: `/v1/tables/${tableId}/files?name=${encodeURIComponent(name)}`,
    headers: { authorization: `Bearer ${who}`, 'content-type': mime },
    payload: Buffer.from(name),
  })
const file = async (name: string, mime?: string, tableId?: string): Promise<FileInfo> =>
  (await upload(name, mime, tableId)).json()
const write = (fields: Record<string, unknown>, id = row.id) =>
  h.call(token, 'PATCH', `/v1/tables/${shop.orders.id}/records`, { records: [{ id, fields }] })
const read = async (): Promise<TableRecord> =>
  shop.ok('GET', `/v1/tables/${shop.orders.id}/records/${row.id}?format=names`)
const content = (id: string, who = token) =>
  h.app.inject({ url: `/v1/files/${id}/content`, headers: { authorization: `Bearer ${who}` } })

it('đưa file vào ô, đọc lại đúng thứ tự, và lịch sử ghi tên file', async () => {
  const [a, b, contract] = [await file('a.png'), await file('b.png'), await file('hd.pdf', 'a/pdf')]
  const { status } = await write({ 'Ảnh giao hàng': [b.id, a.id], 'Hợp đồng': [contract.id] })
  expect(status).toBe(200)
  expect((await read()).fields).toMatchObject({
    'Ảnh giao hàng': [b, a],
    'Hợp đồng': [contract],
  })
  expect((await content(a.id)).statusCode).toBe(200)
  const { items } = await shop.ok('GET', `/v1/tables/${shop.orders.id}/records/${row.id}/history`)
  expect(items[0].changes).toContainEqual({ field: 'Ảnh giao hàng', from: '', to: 'b.png, a.png' })
})

it('lọc được ô có và không có file, nhưng không sắp xếp theo cột file', async () => {
  const filter = (op: string) => ({
    filter: { match: 'all', conditions: [{ field: 'Hợp đồng', op }] },
  })
  expect(await shop.names(filter('notEmpty'))).toEqual(['DH-1'])
  expect(await shop.names(filter('empty'))).toEqual(['DH-2'])
  const sorted = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/query`, {
    sorts: [{ field: 'Hợp đồng' }],
  })
  expect(sorted.status).toBe(400)
})

it('cột ảnh chỉ nhận ảnh, cột một ảnh chỉ nhận một, file của bảng khác thì từ chối', async () => {
  const [a, b, text] = [await file('1.png'), await file('2.png'), await file('x.txt', 'text/plain')]
  const elsewhere = await file('khác.png', 'image/png', shop.customers.id)
  expect((await write({ 'Ảnh bìa': [a.id, b.id] })).status).toBe(400)
  expect((await write({ 'Ảnh bìa': [text.id] })).status).toBe(400)
  expect((await write({ 'Ảnh bìa': [elsewhere.id] })).status).toBe(400)
  expect((await write({ 'Ảnh bìa': ['a.png'] })).status).toBe(400)
  expect((await write({ 'Ảnh bìa': a.id })).status).toBe(200)
})

it('người không xem được bộ dữ liệu thì không tải lên và không xem được file', async () => {
  const stranger = (await h.createUser('member')).token
  const secret = await file('mật.png')
  expect((await upload('x.png', 'image/png', shop.orders.id, stranger)).statusCode).toBe(404)
  expect((await content(secret.id, stranger)).statusCode).toBe(404)
})

it('đổi từ một ảnh sang nhiều ảnh giữ nguyên ảnh, chiều ngược lại thì không nhận', async () => {
  const { fields } = await shop.ok('GET', `/v1/tables/${shop.orders.id}`)
  const cover = fields.find(({ name }: Field) => name === 'Ảnh bìa') as Field
  const change = (type: string) => h.call(token, 'PATCH', `/v1/fields/${cover.id}`, { type })
  const before = (await read()).fields['Ảnh bìa']
  expect((await change('images')).status).toBe(200)
  expect((await read()).fields['Ảnh bìa']).toEqual(before)
  expect((await change('image')).status).toBe(400)
  expect((await change('text')).status).toBe(400)
})

it('chỉ dọn file không ô nào giữ, và chờ một ngày để còn hoàn tác', async () => {
  const [kept, dropped, never] = [await file('k.png'), await file('d.png'), await file('n.png')]
  await write({ 'Ảnh giao hàng': [kept.id, dropped.id] })
  await write({ 'Ảnh giao hàng': [kept.id] })
  const { db } = h.services
  const old = new Date(Date.now() - 2 * DAY)
  const ids = [kept.id, dropped.id, never.id]
  await db.update(files).set({ createdAt: old }).where(inArray(files.id, ids))
  await removeUnsentFiles(h.services)
  const codes = async () => Promise.all(ids.map(async (id) => (await content(id)).statusCode))
  expect(await codes()).toEqual([200, 200, 404])
  await db.update(files).set({ releasedAt: old }).where(eq(files.id, dropped.id))
  await removeUnsentFiles(h.services)
  expect(await codes()).toEqual([200, 404, 404])
})
