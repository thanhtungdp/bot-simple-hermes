import { afterAll, beforeAll, expect, it } from 'vitest'
import {
  MOCK_LOGIN,
  type MockDashboard,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let hermes: MockDashboard
beforeAll(async () => {
  h = await createHarness()
  hermes = await startMockDashboard()
})
afterAll(async () => {
  await h.jobs.close()
  hermes.close()
  await h.close()
})

const prompts = () => hermes.calls.filter(({ method }) => method === 'prompt.submit')

it('bot nghe tin thoại qua bản chép lời, chưa cài dịch vụ nghe thì nhận file', async () => {
  const { token } = await h.createUser()
  const { body } = await h.call(token, 'POST', '/v1/agent-servers', {
    name: 'Hermes',
    baseUrl: hermes.url,
    login: MOCK_LOGIN,
  })
  const speak = async (name: string) => {
    const { body: bot } = await h.call(token, 'POST', '/v1/agents', {
      serverId: body.server.id,
      name,
      color: '#FF9A4D',
      shape: 'round',
    })
    const { body: room } = await h.call(token, 'POST', `/v1/agents/${bot.id}/conversation`)
    const base = `/v1/conversations/${room.id}`
    const file = await h.app.inject({
      method: 'POST',
      url: `${base}/files?name=voice.webm&duration=4`,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' },
      payload: Buffer.from('tiếng nói'),
    })
    expect(file.json().duration).toBe(4)
    const before = prompts().length
    await h.call(token, 'POST', `${base}/messages`, { fileIds: [file.json().id] })
    await h.jobs.drain()
    await expect.poll(() => prompts().length).toBe(before + 1)
    // Bỏ dòng cuối: lời dặn cách gửi file.
    return String(prompts().at(-1)?.params.text).split('\n').slice(0, -1).join('\n')
  }
  expect(await speak('Một')).toBe('[Voice message, transcribed] làm báo giá cho chị Lan')
  hermes.state.transcript = null
  expect(await speak('Hai')).toBe('@file:attachments/voice.webm')
})
