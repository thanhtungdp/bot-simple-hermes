import type { Form, PublicForm } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'
import { SUBMITS_PER_MINUTE } from './route'

let h: Harness
let shop: Shop
let token: string
let forms: string

const pathOf = (form: Form) => `/hooks/form/${new URL(form.url).pathname.split('/').at(-1)}`
const create = (body: object = {}): Promise<Form> =>
  shop.ok('POST', forms, {
    title: 'Đặt hàng',
    questions: [
      { field: 'Mã đơn', label: 'Tên của bạn', required: true },
      { field: 'Giá trị' },
      { field: 'Trạng thái' },
      { field: 'Hạn giao' },
      { field: 'Đã xuất hóa đơn' },
    ],
    ...body,
  })
/** Mỗi người điền là một địa chỉ mạng riêng, để không vướng giới hạn số lần gửi. */
let visitor = 0
const submit = (form: Form, answers: object, more: object = {}, headers = {}) =>
  h.call(
    undefined,
    'POST',
    pathOf(form),
    { answers, ...more },
    {
      'x-forwarded-for': `10.0.0.${++visitor}`,
      ...headers,
    },
  )
const id = (name: string) => shop.field(name).id
const history = async () => (await shop.query(shop.orders.id)).items

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000', TRUST_PROXY: '1' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  forms = `/v1/tables/${shop.orders.id}/forms`
})
afterAll(() => h.close())

describe('biểu mẫu công khai', () => {
  it('người không có tài khoản điền thì thành một dòng mới', async () => {
    const form = await create({ thanks: 'Cảm ơn bạn' })
    const seen = await h.call(undefined, 'GET', pathOf(form))
    const page = seen.body as PublicForm
    expect(page).toMatchObject({
      title: 'Đặt hàng',
      questions: [
        { id: id('Mã đơn'), label: 'Tên của bạn', required: true, type: 'text' },
        { label: 'Giá trị', type: 'money' },
        { type: 'select', choices: [{ name: 'Mới' }, { name: 'Đang giao' }, { name: 'Đã giao' }] },
        { type: 'date' },
        { type: 'check' },
      ],
    })
    const sent = await submit(form, {
      [id('Mã đơn')]: 'Lan',
      [id('Giá trị')]: '1.400.000',
      [id('Trạng thái')]: page.questions[2]?.choices[0]?.id,
      [id('Hạn giao')]: '2026-12-31',
      [id('Đã xuất hóa đơn')]: true,
    })
    expect(sent.body).toEqual({ thanks: 'Cảm ơn bạn' })
    const [row] = await history()
    expect(row?.fields).toMatchObject({
      'Mã đơn': 'Lan',
      'Giá trị': 1_400_000,
      'Trạng thái': 'Mới',
      'Hạn giao': '2026-12-31',
      'Đã xuất hóa đơn': true,
    })
    const { items } = await shop.ok(
      'GET',
      `/v1/tables/${shop.orders.id}/records/${row?.id}/history`,
    )
    expect(items).toMatchObject([
      { action: 'created', actorKind: 'system', actorId: null, actorName: 'Đặt hàng' },
    ])
    expect((await shop.ok('GET', forms)).items).toMatchObject([{ id: form.id, submissions: 1 }])
  })

  it('không ghi được vào cột không hỏi, câu bắt buộc phải có trả lời', async () => {
    const form = await create()
    const before = (await history()).length
    const missing = await submit(form, { [id('Giá trị')]: 5 })
    expect(missing.status).toBe(400)
    expect(missing.body.error.issues).toMatchObject([{ path: id('Mã đơn') }])
    expect((await submit(form, { [id('Mã đơn')]: 'A', [id('Hạn giao')]: 'mai' })).status).toBe(400)
    expect((await history()).length).toBe(before)

    await submit(form, { [id('Mã đơn')]: 'Bình', [id('Số lượng')]: 9, [id('Phụ trách')]: 'x' })
    const row = (await history()).find(({ fields }) => fields['Mã đơn'] === 'Bình')
    expect(row?.fields['Số lượng'] ?? null).toBeNull()
  })

  it('bấm gửi hai lần chỉ ra một dòng, máy điền ô bẫy thì không ra dòng nào', async () => {
    const form = await create()
    const before = (await history()).length
    const key = { 'idempotency-key': crypto.randomUUID() }
    await submit(form, { [id('Mã đơn')]: 'Chi' }, {}, key)
    expect((await submit(form, { [id('Mã đơn')]: 'Chi' }, {}, key)).status).toBe(200)
    expect((await submit(form, { [id('Mã đơn')]: 'Rác' }, { website: 'x' })).status).toBe(200)
    expect((await history()).length).toBe(before + 1)
  })

  it('một địa chỉ mạng không gửi dồn dập được', async () => {
    const form = await create()
    const from = { 'x-forwarded-for': '10.9.9.9' }
    const codes: number[] = []
    for (let i = 0; i <= SUBMITS_PER_MINUTE; i += 1) {
      codes.push((await submit(form, {}, {}, from)).status)
    }
    expect(codes.at(-2)).toBe(400)
    expect(codes.at(-1)).toBe(429)
  })

  it('tắt, xóa biểu mẫu hay bỏ bảng vào thùng rác thì đường dẫn hết dùng được', async () => {
    const form = await create()
    const status = async () => (await h.call(undefined, 'GET', pathOf(form))).status
    await shop.ok('PATCH', `/v1/forms/${form.id}`, { enabled: false })
    expect(await status()).toBe(404)
    expect((await submit(form, { [id('Mã đơn')]: 'X' })).status).toBe(404)
    const open = await shop.ok('PATCH', `/v1/forms/${form.id}`, { enabled: true, title: 'Mới' })
    expect(open).toMatchObject({ title: 'Mới', url: form.url, questions: form.questions })
    expect(await status()).toBe(200)
    await shop.ok('DELETE', `/v1/tables/${shop.orders.id}`)
    expect(await status()).toBe(404)
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/restore`, {})
    expect(await status()).toBe(200)
    await shop.ok('DELETE', `/v1/forms/${form.id}`)
    expect(await status()).toBe(404)
    expect(h.lines.join('')).not.toContain(pathOf(form).split('/').at(-1))
  })

  it('không đưa được cột làm lộ tên khách, tên nhân viên ra ngoài', async () => {
    for (const field of ['Khách', 'Phụ trách']) {
      const { status } = await h.call(token, 'POST', forms, { title: 'A', questions: [{ field }] })
      expect(status).toBe(400)
    }
  })

  it('người không được xem bảng thì không quản lý được biểu mẫu', async () => {
    const form = await create()
    const outsider = (await h.createUser('member')).token
    expect((await h.call(outsider, 'GET', forms)).status).toBeGreaterThanOrEqual(403)
    const change = await h.call(outsider, 'PATCH', `/v1/forms/${form.id}`, { enabled: false })
    expect(change.status).toBeGreaterThanOrEqual(403)
    expect((await h.call(undefined, 'GET', pathOf(form))).status).toBe(200)
  })
})
