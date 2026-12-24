import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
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
  const { id } = (await h.call(owner, 'POST', '/v1/agents', look)).body
  bot = `/v1/agents/${id}/voice`
  room = (await h.call(owner, 'POST', `/v1/agents/${id}/conversation`)).body.id
})
beforeEach(() => {
  hermes.state.stt = { enabled: true, language: 'en', local: { model: 'base' } }
  hermes.state.voice = 'en-US-AriaNeural'
  hermes.state.whisper = 'ready'
})
afterAll(async () => {
  hermes.close()
  await h.close()
})

const check = async () => (await h.call(owner, 'GET', bot)).body
const call = async () => (await h.call(owner, 'GET', `/v1/conversations/${room}/voice`)).body
const setUp = () => h.call(owner, 'POST', `${bot}/setup`, { language: 'vi' })

it('Hermes vừa cài chỉ nghe tiếng Anh, một nút là chuyển hết sang tiếng Việt', async () => {
  expect(await check()).toMatchObject({
    hearing: 'ready',
    hearingService: 'Local Whisper',
    hearingLanguage: 'en',
    localModel: 'base',
    voice: 'en-US-AriaNeural',
  })
  expect((await setUp()).status).toBe(200)
  expect(await check()).toMatchObject({
    hearing: 'ready',
    hearingLanguage: 'vi',
    localModel: 'small',
    voice: 'vi-VN-HoaiMyNeural',
  })
})

it('giữ nguyên mô hình lớn và giọng tiếng Việt đã chọn', async () => {
  hermes.state.stt = { enabled: false, language: 'en', local: { model: 'large-v3' } }
  hermes.state.voice = 'vi-VN-NamMinhNeural'
  expect((await check()).hearing).toBe('off')
  expect(await call()).toMatchObject({ mode: 'none', missing: 'setup' })
  await setUp()
  expect(await check()).toMatchObject({
    hearing: 'ready',
    localModel: 'large-v3',
    voice: 'vi-VN-NamMinhNeural',
  })
  expect(await call()).toMatchObject({ mode: 'turns', missing: null })
})

it('dịch vụ trả phí thiếu khóa thì chuyển sang bản miễn phí và cài phần còn thiếu', async () => {
  hermes.state.stt = { enabled: true, provider: 'groq', local: { model: 'base' } }
  hermes.state.whisper = 'needs_setup'
  expect(await check()).toMatchObject({ hearing: 'account', hearingService: 'Groq' })
  await setUp()
  expect(hermes.state.whisper).toBe('ready')
  expect(await check()).toMatchObject({ hearing: 'ready', hearingService: 'Local Whisper' })
})

it('khóa ghi thẳng trong cấu hình cũng tính là dùng được', async () => {
  hermes.state.stt = { enabled: true, provider: 'groq', groq: { api_key: 'x' } }
  expect(await call()).toMatchObject({ mode: 'turns', missing: null })
})

it('thành viên không tự cài được', async () => {
  const member = (await h.createUser('member', ['chat.read', 'chat.write'])).token
  expect((await h.call(member, 'POST', `${bot}/setup`, { language: 'vi' })).status).toBe(403)
})
