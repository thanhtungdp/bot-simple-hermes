import type { AddressInfo } from 'node:net'
import type { Role } from '@simple/contracts'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import WebSocket from 'ws'
import {
  MOCK_LOGIN,
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let hermes: MockDashboard
let owner: string
let path: string
let id: string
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
  id = (await h.call(owner, 'POST', '/v1/agents', look)).body.id
  path = `/v1/agents/${id}/screen`
})
afterAll(async () => {
  hermes.close()
  await h.close()
})

async function watch(role: Role = 'owner') {
  const notices: Record<string, unknown>[] = []
  const frames: string[] = []
  const headers = { cookie: await h.signIn(role), origin: h.services.config.PUBLIC_URL }
  if (!h.app.server.listening) await h.app.listen({ host: '127.0.0.1', port: 0 })
  const { port } = h.app.server.address() as AddressInfo
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/screen/${id}`, { headers })
  socket.on('message', (data, binary) => {
    if (binary) frames.push(String(data))
    else notices.push(JSON.parse(String(data)))
  })
  await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject))
  await vi.waitFor(() => expect(frames).toEqual(['RFB 003.008\n']))
  return { socket, notices }
}

it('xem trạng thái, bật tắt và cho bot tự bật', async () => {
  const status = async () => (await h.call(owner, 'GET', path)).body
  expect(await status()).toEqual({
    installed: true,
    running: true,
    blocker: null,
    setup: null,
    installCommand: null,
    autoStart: false,
  })
  await h.call(owner, 'POST', `${path}/stop`)
  await h.call(owner, 'POST', `${path}/auto-start`, { enabled: true })
  expect(await status()).toMatchObject({ running: false, autoStart: true })
  await h.call(owner, 'POST', `${path}/start`)
  expect((await status()).running).toBe(true)
})

it('chỉ quản trị viên được xem', async () => {
  const member = (await h.createUser('member', ['chat.read', 'chat.write'])).token
  expect((await h.call(member, 'GET', path)).status).toBe(403)
  await expect(watch('member')).rejects.toThrow('403')
  await expect(watch('admin')).resolves.toBeDefined()
})

it('cầm chuột thì bot nhường, người khác thấy tên, đóng xem thì trả lại', async () => {
  const first = await watch()
  const second = await watch()
  await vi.waitFor(() => expect(first.notices.at(-1)).toEqual({ holder: 'bot', name: null }))
  first.socket.send(Buffer.from('chuột trước'))
  first.socket.send('take')
  await vi.waitFor(() => expect(first.notices.at(-1)).toEqual({ holder: 'me', name: null }))
  await vi.waitFor(() =>
    expect(second.notices.at(-1)).toEqual({ holder: 'other', name: expect.any(String) }),
  )
  first.socket.send(Buffer.from('chuột sau'))
  second.socket.send(Buffer.from('chen ngang'))
  await vi.waitFor(() => expect(hermes.display.received).toEqual(['chuột sau']))

  first.socket.close(1000)
  await vi.waitFor(() => expect(second.notices.at(-1)).toMatchObject({ holder: 'bot' }))
  second.socket.close(1000)
})

it('mất mạng giữa chừng thì giữ quyền, người khác vẫn lấy lại được', async () => {
  const lost = await watch()
  lost.socket.send('take')
  await vi.waitFor(() => expect(lost.notices.at(-1)).toMatchObject({ holder: 'me' }))
  lost.socket.terminate()
  await vi.waitFor(() => expect(hermes.display.closed).toContain(3000))
  expect(hermes.display.holder).not.toBeNull()

  const next = await watch()
  await vi.waitFor(() => expect(next.notices.at(-1)).toMatchObject({ holder: 'other' }))
  next.socket.send('handBack')
  await vi.waitFor(() => expect(hermes.display.holder).toBeNull())
  next.socket.close(1000)
})

it('chưa có màn hình thì cài được từ xa, thiếu quyền thì nói rõ lý do', async () => {
  const progress = async () => (await h.call(owner, 'GET', `${path}/install`)).body
  hermes.display.installed = false
  hermes.display.installCode = -2
  expect((await h.call(owner, 'GET', path)).body).toMatchObject({
    installed: false,
    setup: 'install',
    installCommand: 'apt-get update && apt-get install -y xfwm4',
  })
  expect(await progress()).toEqual({ state: 'idle', line: null })
  await h.call(owner, 'POST', `${path}/install`)
  expect((await progress()).state).toBe('running')
  await vi.waitFor(async () => expect((await progress()).state).toBe('needsRoot'))

  hermes.display.installCode = 0
  await h.call(owner, 'POST', `${path}/install`)
  await vi.waitFor(async () =>
    expect(await progress()).toEqual({ state: 'done', line: 'Setting up xfwm4' }),
  )
  expect((await h.call(owner, 'GET', path)).body).toMatchObject({ installed: true, setup: null })
})
