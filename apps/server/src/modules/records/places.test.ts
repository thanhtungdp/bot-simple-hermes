import type { Field, RecordPlaces, View } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop, type Shop } from '../../../test/tables-kit'
import { followMapLink } from './operations/map-link'

let h: Harness
let shop: Shop
let token: string
let place: Field
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  token = (await h.createUser()).token
  shop = await createShop(h, token)
  place = await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
    name: 'Nơi giao',
    type: 'location',
  })
  await shop.add(shop.orders.id, [
    { 'Mã đơn': 'HCM', 'Nơi giao': '10.7769,106.7009', 'Trạng thái': 'Mới' },
    { 'Mã đơn': 'HN', 'Nơi giao': 'https://www.google.com/maps/@21.0278,105.8342,12z' },
    { 'Mã đơn': 'Sydney', 'Nơi giao': '33°51\'24.5"S 151°12\'55.1"E' },
    { 'Mã đơn': 'Fiji', 'Nơi giao': '-17.7, 178' },
    { 'Mã đơn': 'Chưa rõ' },
  ])
})
afterAll(() => h.close())

const places = (body: Record<string, unknown> = {}): Promise<RecordPlaces> =>
  shop.ok('POST', `/v1/tables/${shop.orders.id}/places`, { field: 'Nơi giao', ...body })
const titles = async (body?: Record<string, unknown>) =>
  (await places(body)).places.map(({ title }) => title).sort()

describe('cột vị trí', () => {
  it('lưu một cách viết, không nhận chữ không phải vị trí', async () => {
    const { items } = await shop.query(shop.orders.id)
    expect(items.map(({ fields }) => fields['Nơi giao'])).toEqual([
      '10.7769, 106.7009',
      '21.0278, 105.8342',
      '-33.856806, 151.215306',
      '-17.7, 178',
      undefined,
    ])
    const bad = await h.call(token, 'POST', `/v1/tables/${shop.orders.id}/records`, {
      records: [{ 'Nơi giao': '12 Lê Lợi' }],
    })
    expect(bad.status).toBeGreaterThanOrEqual(400)
  })

  it('lọc theo có hay chưa có vị trí', async () => {
    const filter = (op: string) => ({ filter: { conditions: [{ field: 'Nơi giao', op }] } })
    expect(await shop.names(filter('empty'))).toEqual(['Chưa rõ'])
    expect(await shop.names(filter('notEmpty'))).toHaveLength(4)
  })

  it('đổi từ cột chữ sang và ngược lại', async () => {
    const text: Field = await shop.ok('POST', `/v1/tables/${shop.orders.id}/fields`, {
      name: 'Tọa độ chữ',
      type: 'text',
    })
    const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'X', 'Tọa độ chữ': '10.5 , 106.5' }])
    await shop.ok('PATCH', `/v1/fields/${text.id}`, { type: 'location' })
    const read = async () =>
      (await shop.query(shop.orders.id)).items.find(({ id }) => id === row?.id)?.fields[
        'Tọa độ chữ'
      ]
    expect(await read()).toBe('10.5, 106.5')
    await shop.ok('PATCH', `/v1/fields/${text.id}`, { type: 'text' })
    expect(await read()).toBe('10.5, 106.5')
    await shop.ok('DELETE', `/v1/fields/${text.id}`)
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids: [row?.id] })
  })
})

describe('bản đồ', () => {
  it('trả mọi điểm kèm tên, màu và khung ôm hết', async () => {
    const all = await places({ tint: 'Trạng thái' })
    expect(all.exact).toBe(true)
    expect(all.places).toHaveLength(4)
    const [status] = shop.field('Trạng thái').choices
    expect(all.places.find(({ title }) => title === 'HCM')).toMatchObject({
      lat: 10.7769,
      lng: 106.7009,
      count: 1,
      tint: status?.id,
    })
    expect(all.box).toEqual({ south: -33.856806, west: 105.8342, north: 21.0278, east: 178 })
  })

  it('chỉ lấy trong khung, kể cả khung vắt qua đường đổi ngày', async () => {
    expect(await titles({ box: { south: 8, west: 102, north: 24, east: 110 } })).toEqual([
      'HCM',
      'HN',
    ])
    expect(await titles({ box: { south: -30, west: 170, north: 0, east: -170 } })).toEqual(['Fiji'])
    expect(await titles({ search: 'hcm' })).toEqual(['HCM'])
  })

  it('quá nhiều điểm thì gom ô, tổng vẫn đúng, phóng to thì ra từng điểm', async () => {
    const table = (await shop.ok('POST', `/v1/bases/${shop.base.id}/tables`, {
      name: 'Nhiều điểm',
      fields: [
        { name: 'Tên', type: 'text' },
        { name: 'Ở', type: 'location' },
      ],
    })) as { id: string; fields: Field[] }
    // Hai cụm thành phố và một điểm lẻ.
    const { rows } = await h.services.db.execute<{ column: string }>(
      `select "column" from data_fields where id = '${table.fields[1]?.id}'`,
    )
    await h.services.db.execute(`
      insert into data.t_${table.id.replaceAll('-', '')} (id, ${rows[0]?.column})
      select gen_random_uuid(),
        case when n % 2 = 0 then 10.5 else 20.8 end + (n % 500) / 1000.0 || ', ' ||
        case when n % 2 = 0 then 106.5 else 105.6 end + (n / 500) / 100.0
      from generate_series(1, 21000) n
      union all select gen_random_uuid(), '48.85, 2.35'`)
    const ask = (body: Record<string, unknown>): Promise<RecordPlaces> =>
      shop.ok('POST', `/v1/tables/${table.id}/places`, { field: 'Ở', ...body })
    const sum = ({ places: items }: RecordPlaces) => items.reduce((all, one) => all + one.count, 0)
    const all = await ask({})
    expect(all.exact).toBe(false)
    expect(all.places.length).toBeLessThan(200)
    expect(sum(all)).toBe(21_001)
    expect(all.places.find(({ lng }) => lng < 10)).toMatchObject({ count: 1, lat: 48.85 })
    const south = await ask({ box: { south: 8, west: 104, north: 12, east: 109 }, zoom: 7 })
    expect(sum(south)).toBe(10_500)
    const street = await ask({
      box: { south: 10.5, west: 106.5, north: 10.55, east: 106.55 },
      zoom: 14,
    })
    expect(street.places.length).toBeGreaterThan(10)
    expect(street.places.every(({ id, count }) => id && count === 1)).toBe(true)
  })
})

describe('cách xem Bản đồ và Gantt', () => {
  const create = (body: Record<string, unknown>) =>
    h.call(token, 'POST', `/v1/tables/${shop.orders.id}/views`, body)

  it('tự chọn cột, đổi và bỏ được', async () => {
    const map: View = await shop.ok('POST', `/v1/tables/${shop.orders.id}/views`, {
      name: 'Bản đồ',
      type: 'map',
    })
    expect(map.config).toMatchObject({ by: place.id, tint: shop.field('Trạng thái').id })
    const gantt: View = await shop.ok('POST', `/v1/tables/${shop.orders.id}/views`, {
      name: 'Tiến độ',
      type: 'gantt',
      config: { by: 'Hạn giao', tint: null },
    })
    expect(gantt.config).toMatchObject({ by: shop.field('Hạn giao').id, until: null, tint: null })
    const kept: View = await shop.ok('PATCH', `/v1/views/${gantt.id}`, { config: { hidden: [] } })
    expect(kept.config.tint).toBeNull()
  })

  it('báo rõ khi chọn sai loại cột', async () => {
    expect((await create({ name: 'Sai', type: 'map', config: { by: 'Hạn giao' } })).status).toBe(
      400,
    )
    const wrong = { name: 'Sai', type: 'gantt', config: { until: 'Mã đơn' } }
    expect((await create(wrong)).status).toBe(400)
  })
})

describe('link rút gọn', () => {
  const go = (steps: Record<string, string | { body: string }>) => {
    const asked: string[] = []
    const load = (async (url: URL) => {
      asked.push(url.href)
      const step = steps[url.href]
      return typeof step === 'string'
        ? new Response(null, { status: 302, headers: { location: step } })
        : new Response(step?.body ?? '', { status: step ? 200 : 404 })
    }) as unknown as typeof fetch
    return { asked, load }
  }
  const SHORT = 'https://maps.app.goo.gl/abc'

  it('đi theo từng bước tới khi thấy tọa độ', async () => {
    const { load, asked } = go({ [SHORT]: 'https://www.google.com/maps/@10.7769,106.7009,15z' })
    expect(await followMapLink(SHORT, load)).toEqual({ lat: 10.7769, lng: 106.7009 })
    expect(asked).toEqual([SHORT])
  })

  it('đọc trong trang khi link chỉ có tên', async () => {
    const page = 'https://www.google.com/maps/place/Quan+An'
    const { load } = go({
      [SHORT]: page,
      [page]: {
        body: '<meta content="https://maps.google.com/staticmap?center=10.7769%2C106.7009&amp;zoom=1">',
      },
    })
    expect(await followMapLink(SHORT, load)).toEqual({ lat: 10.7769, lng: 106.7009 })
  })

  it('không bao giờ gọi ra ngoài máy của Google', async () => {
    for (const bad of [
      'http://169.254.169.254/x',
      'https://google.com.evil.example/',
      'https://www.google.com:8443/',
    ]) {
      const { load, asked } = go({ [SHORT]: bad })
      expect(await followMapLink(SHORT, load)).toBeNull()
      expect(asked).toEqual([SHORT])
    }
  })
})
