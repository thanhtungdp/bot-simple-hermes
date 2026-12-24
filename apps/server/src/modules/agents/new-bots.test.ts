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
let server: string
beforeAll(async () => {
  h = await createHarness()
  hermes = await startMockDashboard()
  owner = (await h.createUser()).token
  const { body } = await h.call(owner, 'POST', '/v1/agent-servers', {
    name: 'Hermes',
    baseUrl: hermes.url,
    login: MOCK_LOGIN,
  })
  server = body.server.id
})
afterAll(async () => {
  hermes.close()
  await h.close()
})

const draft = (request: string, token = owner) =>
  h.call(token, 'POST', `/v1/agent-servers/${server}/drafts`, { request })
const LOOK = { color: '#FF9A4D', shape: 'round' }

it('một câu yêu cầu thành danh sách bot để xem lại, chưa tạo gì', async () => {
  const bots = [
    { name: 'Kế toán', role: 'Đối soát', instructions: 'Bạn lo sổ sách.' },
    { name: 'Kho' },
  ]
  hermes.state.answer = `Đây ạ:\n\`\`\`json\n${JSON.stringify({ bots })}\n\`\`\``
  const { status, body } = await draft('hai bot kế toán và kho')
  expect(status).toBe(200)
  expect(body.items).toEqual([bots[0], { name: 'Kho', role: '', instructions: '' }])
  expect(hermes.state.profiles).toHaveLength(2)
})

it('mô hình trả lời lạc đề thì báo để viết lại', async () => {
  hermes.state.answer = 'Tôi không hiểu'
  expect((await draft('???')).status).toBe(400)
})

it('tạo bot kèm profile mới, đọc và sửa được lời dặn', async () => {
  const make = (name: string, instructions: string) =>
    h.call(owner, 'POST', '/v1/agents', {
      serverId: server,
      name,
      ...LOOK,
      newProfile: { instructions },
    })
  const first = await make('Kế toán', 'Bạn lo sổ sách.')
  expect(first.body).toMatchObject({ name: 'Kế toán', profile: 'bot-ke-toan' })
  expect((await make('Kế toán', '')).body.profile).toBe('bot-ke-toan-2')
  expect(hermes.state.souls['bot-ke-toan-2']).toBe('Bạn là trợ lý.')

  const path = `/v1/agents/${first.body.id}/instructions`
  expect((await h.call(owner, 'GET', path)).body.instructions).toBe('Bạn lo sổ sách.')
  await h.call(owner, 'PATCH', path, { instructions: 'Trả lời thật ngắn.' })
  expect(hermes.state.souls['bot-ke-toan']).toBe('Trả lời thật ngắn.')
})

it('thành viên không tự tạo bot được', async () => {
  const { token } = await h.createUser('member')
  expect((await draft('một bot', token)).status).toBe(403)
})
