import type { Chart, Department, Seat } from '@simple/contracts'
import { agentServers, agents, orgChart, outbox } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let owner: Awaited<ReturnType<Harness['createUser']>>
beforeAll(async () => {
  h = await createHarness()
  owner = await h.createUser()
})
afterAll(() => h.close())
beforeEach(async () => {
  await h.services.db.delete(orgChart)
})

const id = () => crypto.randomUUID()
const department = (change: Partial<Department> = {}): Department => ({
  id: id(),
  name: 'Kinh doanh',
  color: 'blue',
  top: false,
  x: 0,
  y: 0,
  teams: [],
  ...change,
})
const seat = (change: Partial<Seat> = {}): Seat => ({
  id: id(),
  departmentId: null,
  teamId: null,
  title: 'Bán hàng',
  goal: '',
  duties: ['Tìm khách mới'],
  holderId: null,
  lead: false,
  x: 12,
  y: 48,
  ...change,
})
const save = (draft: Chart, version = 0, token = owner.token) =>
  h.call(token, 'PATCH', '/v1/chart', { draft, version })
const read = async (token = owner.token) => (await h.call(token, 'GET', '/v1/chart')).body
const addBot = async () => {
  const { db } = h.services
  const [server] = await db
    .insert(agentServers)
    .values({ name: id(), kind: 'hermes', baseUrl: 'http://hermes.test', credential: 'x' })
    .returning()
  const [bot] = await db
    .insert(agents)
    .values({ serverId: server?.id ?? '', name: 'Bot Báo giá', color: '#FF9A4D', shape: 'round' })
    .returning()
  return bot?.id ?? ''
}

it('nháp chỉ người sửa thấy, công bố rồi cả công ty mới thấy', async () => {
  const member = await h.createUser('member', ['chat.read'])
  const sales = department()
  const draft = { departments: [sales], seats: [seat({ departmentId: sales.id, lead: true })] }

  expect(await read()).toMatchObject({ version: 0, publishedAt: null, draft: { seats: [] } })
  expect((await save(draft)).body).toEqual({ version: 1 })
  expect(await read()).toMatchObject({ draft, live: { seats: [] } })
  expect(await read(member.token)).toMatchObject({ draft: null, live: { departments: [] } })

  const published = await h.call(owner.token, 'POST', '/v1/chart/publish', { version: 1 })
  expect(published.body.version).toBe(2)
  const seen = await read(member.token)
  expect(seen).toMatchObject({ draft: null, live: draft })
  expect(seen.publishedAt).toBe(published.body.publishedAt)

  const events = await h.services.db
    .select()
    .from(outbox)
    .where(eq(outbox.type, 'chart.changed'))
    .orderBy(outbox.id)
  expect(events.map(({ payload }) => payload)).toMatchObject([
    { action: 'saved', version: 1, departments: 1, seats: 1 },
    { action: 'published', version: 2 },
  ])
})

it('không có quyền thì không lưu và không công bố được', async () => {
  const member = await h.createUser('member', ['chat.read', 'chat.write'])
  expect((await save({ departments: [], seats: [] }, 0, member.token)).status).toBe(403)
  const publish = await h.call(member.token, 'POST', '/v1/chart/publish', { version: 0 })
  expect(publish.status).toBe(403)
})

it('hai người cùng sửa thì người lưu sau được báo, không đè mất', async () => {
  const first = { departments: [department()], seats: [] }
  await save(first)
  const late = await save({ departments: [], seats: [] }, 0)
  expect(late.status).toBe(409)
  expect(await read()).toMatchObject({ version: 1, draft: first })
  expect((await h.call(owner.token, 'POST', '/v1/chart/publish', { version: 0 })).status).toBe(409)
})

it('từ chối sơ đồ sai: mã lạ, hai trưởng, bot đứng đầu, tổ của bộ phận khác', async () => {
  const team = { id: id(), name: 'Tổ sơ chế', x: 12, y: 48 }
  const sales = department()
  const factory = department({ name: 'Sản xuất', teams: [team] })
  const departments = [sales, factory]
  const at = { departmentId: sales.id }
  const refused: [Seat[], string][] = [
    [[seat({ departmentId: id() })], 'không có trong sơ đồ'],
    [[seat({ ...at, teamId: team.id })], 'không thuộc bộ phận'],
    [[seat({ ...at, holderId: id() })], 'Không tìm thấy người hoặc bot'],
    [[seat({ ...at, lead: true }), seat({ ...at, lead: true })], 'một ghế đứng đầu'],
    [[seat({ lead: true })], 'chưa đứng đầu được'],
    [[seat({ ...at, lead: true, holderId: await addBot() })], 'Bot không đứng đầu'],
    [[seat({ id: sales.id })], 'dùng hai lần'],
  ]
  for (const [seats, message] of refused) {
    const { status, body } = await save({ departments, seats })
    expect(status).toBe(400)
    expect(body.error.message).toContain(message)
  }
  const six = await save({
    departments,
    seats: [seat({ duties: Array.from({ length: 6 }, (_, i) => `Việc ${i}`) })],
  })
  expect(six.status).toBe(400)
})

it('bot bị xóa thì ghế của nó thành ghế trống và sơ đồ vẫn lưu được', async () => {
  const bot = await addBot()
  const sales = department()
  const seats = [seat({ departmentId: sales.id, holderId: bot })]
  await save({ departments: [sales], seats })
  const before = await read()
  expect(before.draft.seats[0].holderId).toBe(bot)
  expect(before.holders).toEqual([{ id: bot, name: 'Bot Báo giá', kind: 'bot' }])
  await h.services.db.delete(agents).where(eq(agents.id, bot))
  const { draft, version } = await read()
  expect(draft.seats[0].holderId).toBeNull()
  expect((await save(draft, version)).status).toBe(200)
})
