import type { Base, Field, Permission, Table, TableRecord } from '@simple/contracts'
import type { Harness } from './harness'

type Body = Record<string, unknown>

/** Dựng nhanh một bộ dữ liệu bán hàng để kiểm thử. */
export async function createShop(h: Harness, token: string) {
  const ok = async (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: Body) => {
    const response = await h.call(token, method, url, body)
    if (response.status !== 200) throw new Error(JSON.stringify(response.body))
    return response.body
  }
  const base = (await ok('POST', '/v1/bases', { name: `Bán hàng ${crypto.randomUUID()}` })) as Base
  const table = async (name: string, fields: Body[]) =>
    (await ok('POST', `/v1/bases/${base.id}/tables`, { name, fields })) as Table
  const customers = await table('Khách hàng', [
    { name: 'Tên', type: 'text' },
    { name: 'Điện thoại', type: 'phone' },
  ])
  const orders = await table('Đơn hàng', [
    { name: 'Mã đơn', type: 'text' },
    { name: 'Khách', type: 'link', linkTableId: customers.id },
    { name: 'Giá trị', type: 'money' },
    { name: 'Số lượng', type: 'number' },
    {
      name: 'Trạng thái',
      type: 'select',
      choices: [{ name: 'Mới' }, { name: 'Đang giao' }, { name: 'Đã giao', done: true }],
    },
    { name: 'Hạn giao', type: 'date', due: true },
    { name: 'Phụ trách', type: 'person' },
    { name: 'Đã xuất hóa đơn', type: 'check' },
  ])
  const add = async (tableId: string, records: Body[]) =>
    (await ok('POST', `/v1/tables/${tableId}/records`, { records, format: 'names' }))
      .items as TableRecord[]
  const query = async (tableId: string, body: Body = {}) =>
    (await ok('POST', `/v1/tables/${tableId}/query`, { format: 'names', ...body })) as {
      items: TableRecord[]
      nextCursor: string | null
    }
  const names = async (body: Body = {}) =>
    (await query(orders.id, body)).items.map(({ fields }) => fields['Mã đơn'])
  const field = (name: string) => orders.fields.find((item) => item.name === name) as Field
  return { ok, base, customers, orders, add, query, names, field }
}

export type Shop = Awaited<ReturnType<typeof createShop>>
export const DATA: readonly Permission[] = ['data.read', 'data.write', 'data.build']
