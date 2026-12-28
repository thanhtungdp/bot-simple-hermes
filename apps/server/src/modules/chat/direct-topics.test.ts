import type { Message } from '@simple/contracts'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let token: string
let botId: string
let base: string
let runs = 0

beforeAll(async () => {
  h = await createHarness()
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  const owner = (await h.createUser('owner')).token
  const { body } = await h.call(owner, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: hermes.url,
    login: { method: 'key', key: MOCK_KEY },
    maxConcurrentRuns: 10,
  })
  const look = { serverId: body.server.id, name: 'Vy', color: '#FF9A4D', shape: 'round' }
  botId = (await h.call(owner, 'POST', '/v1/agents', look)).body.id
  token = (await h.createUser('member')).token
  const { id } = (await h.call(token, 'POST', `/v1/agents/${botId}/conversation`)).body
  base = `/v1/conversations/${id}`
})
afterAll(async () => {
  await jobs.close()
  hermes.close()
  await h.close()
})

const ask = async (text: string, place: { topicId?: string; threadId?: string } = {}) => {
  const { body } = await h.call(token, 'POST', `${base}/messages`, { text, ...place })
  await jobs.drain()
  const run = await hermes.waitForRun(runs++)
  hermes.finish(run, 'completed', { output: `Xong: ${text}` })
  for (let i = 0; i < 200; i++) {
    const { items } = (await h.call(token, 'GET', `${base}/messages`)).body
    const answer = (items as Message[]).find((item) => item.text === `Xong: ${text}`)
    if (answer)
      return { message: body as Message, answer, input: run.input, session: run.sessionId }
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('Bot chưa trả lời')
}
const openTopic = async (title: string) =>
  (await h.call(token, 'POST', `${base}/topics`, { title, icon: '📦' })).body.id as string

it('người dùng tự bật topic khi nhắn riêng với bot, bot nhớ riêng từng topic', async () => {
  const old = await ask('Chuyện cũ')
  expect((await h.call(token, 'POST', `${base}/topics-enabled`, { enabled: true })).status).toBe(
    200,
  )
  const topicId = await openTopic('Báo giá')

  const first = await ask('Làm báo giá', { topicId })
  expect(first.answer).toMatchObject({ topicId, threadId: null })
  expect(first.input).toBe('[Topic "Báo giá"]\n\nLàm báo giá')
  expect(first.session).not.toBe(old.session)
  const second = await ask('Thêm chị Lan', { topicId })
  expect(second).toMatchObject({ input: 'Thêm chị Lan', session: first.session })

  // Topic chung nối tiếp mạch nhớ có từ trước khi bật topic.
  expect(await ask('Chuyện mới')).toMatchObject({ input: 'Chuyện mới', session: old.session })
})

it('luồng trả lời trong topic là một mạch nhớ riêng, kèm tin mở đầu', async () => {
  const topicId = await openTopic('Kho')
  const { answer, session } = await ask('Còn bao nhiêu tấm', { topicId })
  const side = await ask('Loại nào sắp hết', { threadId: answer.id })
  expect(side.answer).toMatchObject({ topicId, threadId: answer.id })
  expect(side.input).toContain('side thread about an earlier message from Vy:\nXong: Còn bao nhiêu')
  expect(side.session).not.toBe(session)
})

it('tin tự động vào đúng topic, và chỉ topic đó biết', async () => {
  const topicId = await openTopic('Ngân hàng')
  const owner = (await h.createUser('owner')).token
  const { body } = await h.call(owner, 'POST', `/v1/agents/${botId}/token`)
  const { topics, id } = (await h.call(token, 'GET', '/v1/conversations')).body.items[0]
  const { number } = topics.find((topic: { id: string }) => topic.id === topicId)
  const notice = { chat_id: id, text: 'Tiền vào 5 triệu', message_thread_id: number }
  const sent = await h.call(undefined, 'POST', `/bot${body.token.token}/sendMessage`, notice)
  expect(sent.body.result.message_thread_id).toBe(number)

  expect((await ask('Có gì mới không')).input).not.toContain('5 triệu')
  expect((await ask('Ai chuyển vậy', { topicId })).input).toContain('- Tiền vào 5 triệu')
})

it('nhắn riêng giữa hai người thì không chia topic', async () => {
  const mai = await h.createUser('member')
  const { body } = await h.call(token, 'POST', `/v1/users/${mai.user.id}/conversation`)
  const url = `/v1/conversations/${body.id}/topics-enabled`
  expect((await h.call(token, 'POST', url, { enabled: true })).status).toBe(400)
})

it('thread của Làm việc không lẫn vào tin cuối của Nhắn tin, chuyển qua lại được', async () => {
  const mine = async () => (await h.call(token, 'GET', '/v1/conversations')).body.items[0]
  const { answer } = await ask('Chào em')
  const opened = await h.call(token, 'POST', `${base}/topics`, { title: 'Kiểm kho', task: true })
  const topicId = opened.body.id as string
  expect(opened.body).toMatchObject({ task: true, icon: '💬' })
  const work = await ask('Kiểm kho tháng 12', { topicId })
  expect((await mine()).lastMessage.id).toBe(answer.id)
  expect((await mine()).lastSeq).toBe(work.answer.seq)

  // Gộp mọi topic thì tin của thread sẽ tràn vào Nhắn tin.
  const off = await h.call(token, 'POST', `${base}/topics-enabled`, { enabled: false })
  expect(off.status).toBe(400)

  const path = `/v1/topics/${topicId}`
  expect((await h.call(token, 'PATCH', path, { task: false })).status).toBe(200)
  expect((await mine()).lastMessage.id).toBe(work.answer.id)
  const general = (await mine()).topics.find((topic: { general: boolean }) => topic.general)
  const refused = await h.call(token, 'PATCH', `/v1/topics/${general.id}`, { task: true })
  expect(refused.status).toBe(400)
})

it('kênh nhóm không mở được thread của Làm việc', async () => {
  const { body } = await h.call(token, 'POST', '/v1/conversations', { title: 'Nhóm' })
  await h.call(token, 'POST', `/v1/conversations/${body.id}/topics-enabled`, { enabled: true })
  const url = `/v1/conversations/${body.id}/topics`
  expect((await h.call(token, 'POST', url, { title: 'Việc', task: true })).status).toBe(400)
})
