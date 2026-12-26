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
  const look = { serverId: body.server.id, name: 'Vy', color: '#FF9A4D', shape: 'round' }
  bot = `/v1/agents/${(await h.call(owner, 'POST', '/v1/agents', look)).body.id}`
})
afterAll(async () => {
  hermes.close()
  await h.close()
})

const state = async () => (await h.call(owner, 'GET', `${bot}/data-tools`)).body
const connect = () => h.call(owner, 'POST', `${bot}/data-tools`, {})

it('cài MCP vào bot bằng mã của bot, nối lại thì thay mã cũ, gỡ được', async () => {
  hermes.state.mcp = [{ name: 'simple', url: 'https://khac.test/mcp', auth: 'none', token: '' }]
  expect(await state()).toEqual({ supported: true, connected: false })
  expect((await connect()).body.error.message).toContain('tạo mã')

  const token = async () => (await h.call(owner, 'POST', `${bot}/token`, {})).body.token.token
  await token()
  expect((await connect()).body).toEqual({ tools: 1 })
  expect(await state()).toEqual({ supported: true, connected: true })
  const second = await token()
  await connect()
  // Bộ công cụ của nơi khác trùng tên thì để nguyên.
  expect(hermes.state.mcp).toEqual([
    expect.objectContaining({ url: 'https://khac.test/mcp' }),
    { name: 'simple2', url: 'https://simple.test/mcp', auth: 'header', token: second },
  ])
  expect(hermes.calls.some(({ method }) => method === 'reload.mcp')).toBe(true)

  await h.call(owner, 'DELETE', `${bot}/data-tools`)
  expect(hermes.state.mcp).toHaveLength(1)
})

it('Hermes không gọi được tới Simple thì gỡ lại và nói rõ, không lộ mã', async () => {
  const { token } = (await h.call(owner, 'GET', `${bot}/token`)).body.token
  hermes.state.mcpTest = { ok: false, error: `Bearer ${token} refused`, tools: [] }
  const { status, body } = await connect()
  expect(status).toBe(400)
  expect(body.error.message).toContain('https://simple.test/mcp')
  expect(JSON.stringify(body)).not.toContain(token)
  expect(hermes.state.mcp).toHaveLength(1)
})
