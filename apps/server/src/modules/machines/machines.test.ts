import type { AddressInfo } from 'node:net'
import { dial } from '@simple/connector/dial'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let hermes: MockDashboard
let token: string
let origin: string
let hangUps: (() => void)[]
let port = 3301
/** Máy của phép thử đang chạy, vì các phép thử dùng chung dữ liệu. */
let current: string

beforeEach(async () => {
  // Mỗi phép thử một cổng nội bộ riêng, vì cổng cũ có thể chưa đóng xong.
  h = await createHarness({
    LINE_URL: `http://127.0.0.1:${++port}`,
    HOST: '127.0.0.1',
    RATE_LIMIT_PER_MINUTE: '100000',
  })
  hermes = await startMockDashboard()
  token = (await h.createUser()).token
  await h.app.listen({ host: '127.0.0.1', port: 0 })
  origin = `http://127.0.0.1:${(h.app.server.address() as AddressInfo).port}`
  hangUps = []
})
afterEach(async () => {
  for (const stop of hangUps) stop()
  await h.jobs.close()
  await h.close()
  await hermes.close()
})

async function add() {
  const { body } = await h.call(token, 'POST', '/v1/machines', { name: 'Mac mini' })
  current = body.machine.id
  return body
}
const codeOf = ({ command }: { command: string }) => command.split(' ').at(-1)
const pair = (code: string | undefined) =>
  h.call(undefined, 'POST', '/connect/pair', { code, hostname: 'mini', platform: 'darwin' })
const read = async () =>
  (await h.call(token, 'GET', '/v1/machines')).body.items.find(
    ({ id }: { id: string }) => id === current,
  )

/** Máy thử chạy đúng mã của Connector, chỉ thay Hermes thật bằng bản giả. */
function turnOn(machineToken: string) {
  const onRevoked = vi.fn()
  const asked: string[] = []
  const stop = dial({
    server: origin,
    token: machineToken,
    log: () => {},
    onRevoked,
    drivers: [
      {
        kind: 'hermes',
        find: async () => ({ kind: 'hermes', version: '1.1.1', problem: null }),
        route: async ({ path, headers, kind }) => {
          asked.push(String(headers['x-simple-grant'] ?? path))
          const cookie = 'rt=1; at=1'
          if (kind === 'http') return { origin: hermes.url, path, headers: { ...headers, cookie } }
          const ask = { method: 'POST', headers: { cookie } }
          const { ticket } = (await (
            await fetch(`${hermes.url}/api/auth/ws-ticket`, ask)
          ).json()) as {
            ticket: string
          }
          return { origin: hermes.url, path: `/api/ws?ticket=${ticket}`, headers: {} }
        },
        stop: () => {},
      },
    ],
  })
  hangUps.push(stop)
  return { stop, onRevoked, asked }
}

const online = () => vi.waitFor(async () => expect((await read()).agents).toHaveLength(1))
async function connected() {
  const invite = await add()
  const { body } = await pair(codeOf(invite))
  const machine = turnOn(body.token)
  await online()
  const path = `/v1/machines/${invite.machine.id}/agent-servers`
  return { ...machine, id: invite.machine.id, token: body.token, path }
}

it('mã dùng đúng một lần, khóa và mã không nằm trong danh sách hay nhật ký', async () => {
  const invite = await add()
  const code = codeOf(invite)
  expect(invite.command).toBe(`curl -fsSL https://simple.test/connect | sh -s ${code}`)
  expect(invite.machine.status).toBe('pending')
  const first = await pair(code)
  expect(first.body.name).toBe('Mac mini')
  expect((await pair(code)).status).toBe(404)
  expect((await pair('0'.repeat(20))).status).toBe(404)
  expect(await read()).toMatchObject({ status: 'offline', hostname: 'mini', platform: 'darwin' })
  const seen = JSON.stringify(await read()) + h.lines.join('')
  expect(seen).not.toContain(code)
  expect(seen).not.toContain(first.body.token)
})

it('người không quản lý bot thì không thấy và không thêm được máy', async () => {
  const other = await h.createUser('member', ['chat.read'])
  expect((await h.call(other.token, 'GET', '/v1/machines')).status).toBe(403)
  expect((await h.call(other.token, 'POST', '/v1/machines', { name: 'x' })).status).toBe(403)
})

it('nối bot trên máy qua đường dây, bấm lại không tạo trùng', async () => {
  const { path, asked } = await connected()
  const first = await h.call(token, 'POST', path, {})
  expect(first.status).toBe(200)
  expect(first.body.server).toMatchObject({ name: 'Mac mini', machine: { online: true } })
  expect(first.body.profiles.map(({ name }: { name: string }) => name)).toEqual([
    'default',
    'Báo giá',
  ])
  expect((await h.call(token, 'POST', path, {})).body.server.id).toBe(first.body.server.id)
  const bot = await h.call(token, 'POST', '/v1/agents', {
    serverId: first.body.server.id,
    name: 'Kho',
    color: '#FF9A4D',
    shape: 'round',
    newProfile: { instructions: 'Lo kho' },
  })
  expect(bot.status).toBe(200)
  expect(asked).toContain('native-profile-create')
})

it('máy tắt thì tin chờ, bật lại thì bot nhận việc', async () => {
  const { path, stop, token: machineToken } = await connected()
  const { server } = (await h.call(token, 'POST', path, {})).body
  const look = { serverId: server.id, color: '#FF9A4D', shape: 'round' }
  const bot = (await h.call(token, 'POST', '/v1/agents', { ...look, name: 'Vy' })).body
  const room = (await h.call(token, 'POST', `/v1/agents/${bot.id}/conversation`)).body
  stop()
  await vi.waitFor(async () => expect((await read()).status).toBe('offline'))
  const sent = await h.call(token, 'POST', `/v1/conversations/${room.id}/messages`, {
    clientMessageId: crypto.randomUUID(),
    text: 'Còn hàng không?',
  })
  expect(sent.status).toBe(200)
  await h.jobs.drain()
  const runs = async () => (await h.call(token, 'GET', '/v1/runs/active')).body.items
  expect(await runs()).toMatchObject([{ status: 'queued', machineOff: true }])
  expect(hermes.submissions.size).toBe(0)
  turnOn(machineToken)
  await online()
  await vi.waitFor(
    async () => {
      void h.jobs.drain()
      expect(hermes.submissions.size).toBe(1)
    },
    { timeout: 8_000, interval: 200 },
  )
  expect((await runs())[0]).toMatchObject({ machineOff: false })
  hermes.emit('message.complete', { text: 'Còn', outcome: 'completed' })
}, 15_000)

it('ngắt máy có hiệu lực ngay, khóa cũ không nối lại được', async () => {
  const { id, path, onRevoked, token: old } = await connected()
  await h.call(token, 'POST', path, {})
  const ended = await h.call(token, 'POST', `/v1/machines/${id}/disconnect`)
  expect(ended.body).toEqual({ removed: false })
  await vi.waitFor(() => expect(onRevoked).toHaveBeenCalled())
  const again = turnOn(old)
  await vi.waitFor(() => expect(again.onRevoked).toHaveBeenCalled())
  expect((await read()).status).toBe('pending')
  expect((await h.call(token, 'POST', path, {})).status).toBe(409)
  // Lấy lệnh mới là dùng lại được, bot và lịch sử vẫn nguyên.
  const invite = await h.call(token, 'POST', `/v1/machines/${id}/code`)
  turnOn((await pair(codeOf(invite.body))).body.token)
  await online()
  expect((await h.call(token, 'POST', path, {})).status).toBe(200)
})

it('máy chưa có bot nào thì ngắt là xóa khỏi danh sách', async () => {
  const { id } = await connected()
  const ended = await h.call(token, 'POST', `/v1/machines/${id}/disconnect`)
  expect(ended.body).toEqual({ removed: true })
  expect(await read()).toBeUndefined()
})

it('cổng nội bộ không nhận địa chỉ thiếu chữ ký', async () => {
  const { id } = await connected()
  const base = `http://127.0.0.1:${port}`
  expect((await fetch(`${base}/${id}/hermes/api/profiles`)).status).toBe(404)
  expect((await fetch(`${base}/${id}/hermes/sai/api/profiles`)).status).toBe(404)
})
