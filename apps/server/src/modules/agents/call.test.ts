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
let botId: string
let voice: string
let room: string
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
  botId = (await h.call(owner, 'POST', '/v1/agents', look)).body.id
  room = `/v1/conversations/${(await h.call(owner, 'POST', `/v1/agents/${botId}/conversation`)).body.id}`
  voice = `${room}/voice`
})
afterAll(async () => {
  await h.jobs.close()
  hermes.close()
  await h.close()
})

it('gọi theo lượt: nghe ra chữ, bot biết đang nói chuyện, rồi đọc thành tiếng', async () => {
  expect((await h.call(owner, 'GET', voice)).body).toEqual({
    mode: 'turns',
    voice: 'en-US-AriaNeural',
    missing: null,
  })
  const audio = Buffer.from('tiếng nói').toString('base64')
  const heard = await h.call(owner, 'POST', `${voice}/hear`, { mime: 'audio/webm', audio })
  expect(heard.body).toEqual({ text: 'làm báo giá cho chị Lan' })

  const said = await h.call(owner, 'POST', `${room}/messages`, { text: 'Chào em', spoken: true })
  expect(said.body.spoken).toBe(true)
  await h.jobs.drain()
  const { text } = await hermes.called('prompt.submit')
  expect(text).toMatch(/^\[Live voice call\..*\n\nChào em\n\[To send a file/s)

  const { body } = await h.call(owner, 'POST', `${voice}/speak`, { text: 'Dạ em nghe' })
  expect(Buffer.from(body.audio, 'base64').toString()).toBe('tiếng: Dạ em nghe')
})

it('gọi liền mạch khi máy chủ có tài khoản, gác máy thì báo lại', async () => {
  const sdp = 'v=0\r\no=- 1\r\n'
  expect((await h.call(owner, 'POST', `${voice}/open`, { sdp })).status).toBe(400)
  hermes.state.live = true
  expect((await h.call(owner, 'GET', voice)).body.mode).toBe('live')
  const { body } = await h.call(owner, 'POST', `${voice}/open`, { sdp })
  expect(body).toEqual({ sdp: `answer:1:${sdp}`, dialect: 'frameless', releaseId: 'phien-1' })
  await h.call(owner, 'POST', `${voice}/close`, { releaseId: body.releaseId })
  expect(hermes.state.released).toEqual(['phien-1'])
})

it('người ngoài không gọi được, chỉ quản trị đổi được giọng', async () => {
  const { token } = await h.createUser('member', ['chat.read', 'chat.write'])
  expect((await h.call(token, 'GET', voice)).status).toBe(404)
  expect((await h.call(token, 'POST', `${voice}/speak`, { text: 'a' })).status).toBe(404)
  const change = { voice: 'vi-VN-HoaiMyNeural' }
  expect((await h.call(token, 'POST', `/v1/agents/${botId}/voice`, change)).status).toBe(403)
  await h.call(owner, 'POST', `/v1/agents/${botId}/voice`, change)
  expect((await h.call(owner, 'GET', `/v1/agents/${botId}/voice`)).body).toMatchObject({
    live: true,
    provider: 'edge',
    voice: 'vi-VN-HoaiMyNeural',
  })
})
