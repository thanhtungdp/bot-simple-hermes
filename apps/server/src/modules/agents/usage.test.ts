import { afterAll, beforeAll, expect, it } from 'vitest'
import {
  MOCK_LOGIN,
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let hermes: MockDashboard
let owner: string
let bot: string
beforeAll(async () => {
  h = await createHarness()
  hermes = await startMockDashboard()
  owner = (await h.createUser()).token
  const { body } = await h.call(owner, 'POST', '/v1/agent-servers', {
    name: 'Hermes',
    baseUrl: hermes.url,
    login: MOCK_LOGIN,
  })
  const made = await h.call(owner, 'POST', '/v1/agents', {
    serverId: body.server.id,
    name: 'Báo giá',
    color: '#FF9A4D',
    shape: 'round',
  })
  bot = made.body.id
})
afterAll(async () => {
  await h.jobs.close()
  hermes.close()
  await h.close()
})

const usage = async (query = '') =>
  (await h.call(owner, 'GET', `/v1/agents/${bot}/usage${query}`)).body

/** Các file kiểm thử dùng chung cơ sở dữ liệu, nên chỉ tìm bot của mình. */
const listed = async () =>
  (await h.call(owner, 'GET', '/v1/agent-usage')).body.items.find(
    (item: { agentId: string }) => item.agentId === bot,
  )

it('đọc và đổi mô hình của bot, mô hình đắt phải xác nhận', async () => {
  const path = `/v1/agents/${bot}/model`
  expect((await h.call(owner, 'GET', path)).body).toEqual({
    provider: 'nha-a',
    model: 'm1',
    providers: [
      { id: 'nha-a', name: 'NHA-A', models: ['m1', 'm2'] },
      { id: 'nha-b', name: 'NHA-B', models: ['dat-tien'] },
    ],
  })
  const set = (provider: string, model: string, confirmed = false) =>
    h.call(owner, 'PATCH', path, { provider, model, confirmed })
  expect((await set('nha-a', 'm2')).status).toBe(200)
  expect(hermes.state.model.model).toBe('m2')

  const warned = await set('nha-b', 'dat-tien')
  expect([warned.status, warned.body.error.message]).toEqual([409, 'Giá cao'])
  expect(hermes.state.model.model).toBe('m2')
  expect((await set('nha-b', 'dat-tien', true)).status).toBe(200)
  expect(hermes.state.model.model).toBe('dat-tien')

  const refused = await set('nha-a', 'sai')
  expect([refused.status, refused.body.error.message]).toEqual([
    400,
    'Hermes không nhận: unknown model',
  ])
})

it('bot chưa làm gì thì đủ ngày, toàn số không', async () => {
  const { total, days, people, models } = await usage('?days=7')
  expect(total).toMatchObject({ runs: 0, averageSeconds: null })
  expect(days).toHaveLength(7)
  expect([people, models]).toEqual([[], []])
  expect(await listed()).toBeUndefined()
})

it('mỗi lượt xong thì cộng vào thống kê của bot', async () => {
  const { body: room } = await h.call(owner, 'POST', `/v1/agents/${bot}/conversation`)
  await h.call(owner, 'POST', `/v1/conversations/${room.id}/messages`, { text: 'Làm báo giá' })
  await h.jobs.drain()
  await hermes.called('prompt.receipt')
  hermes.state.counted = {
    model: 'm1',
    input_tokens: 40,
    cache_read_tokens: 60,
    output_tokens: 7,
    estimated_cost_usd: 0.25,
  }
  hermes.emit('message.complete', { text: 'Xong', outcome: 'completed' })
  // Số token được ghi trước, giờ kết thúc của lượt được ghi ngay sau đó.
  await expect
    .poll(async () => (await usage()).total)
    .toMatchObject({ counted: 1, averageSeconds: expect.any(Number) })

  const { total, days, people, models } = await usage('?days=7&timeZone=Asia/Tokyo')
  const sum = { runs: 1, failed: 0, inputTokens: 100, cachedTokens: 60, outputTokens: 7 }
  expect(total).toMatchObject({ ...sum, costUsd: 0.25, averageSeconds: expect.any(Number) })
  expect(days.at(-1)).toMatchObject(sum)
  expect(people).toMatchObject([{ ...sum, name: 'Anh Tùng' }])
  expect(models).toMatchObject([{ ...sum, model: 'm1' }])
  expect(await listed()).toMatchObject(sum)
})

it('chỉ người quản lý bot xem được, và chỉ nhận khoảng ngày có sẵn', async () => {
  const { token } = await h.createUser('member')
  expect((await h.call(token, 'GET', `/v1/agents/${bot}/usage`)).status).toBe(403)
  expect((await h.call(token, 'GET', '/v1/agent-usage')).status).toBe(403)
  expect((await h.call(owner, 'GET', '/v1/agent-usage?days=8')).status).toBe(400)
  expect((await h.call(owner, 'GET', '/v1/agent-usage?timeZone=Sao/Hoa')).status).toBe(400)
})
