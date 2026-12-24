import type { Agent, Conversation, Message, Topic } from '@simple/contracts'
import { agentRuns, messages as messageTable, pushQueue } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createJobs, type Jobs } from '../../jobs'
import { eraseExpired } from './expiry'

type Someone = Awaited<ReturnType<Harness['createUser']>>
type Extra = { topicId?: string; threadId?: string; replyToId?: string }

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let owner: Someone
let mai: Someone
let bot: Agent
let channel: string

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

beforeEach(async () => {
  await h.services.db.delete(agentRuns)
  await h.services.db.delete(pushQueue)
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: hermes.url,
    login: { method: 'key', key: MOCK_KEY },
    maxConcurrentRuns: 10,
  })
  const look = { name: 'Bot Kho', color: '#FF9A4D', shape: 'round' }
  bot = (await h.call(owner.token, 'POST', '/v1/agents', { serverId: body.server.id, ...look }))
    .body
  const made = await h.call(owner.token, 'POST', '/v1/conversations', {
    title: 'Kinh doanh',
    memberIds: [mai.user.id],
    agentIds: [bot.id],
  })
  channel = made.body.id
  return async () => {
    await jobs.close()
    hermes.close()
  }
})

const base = () => `/v1/conversations/${channel}`
const send = (who: Someone, text: string, extra: Extra = {}) =>
  h.call(who.token, 'POST', `${base()}/messages`, { text, ...extra })
const say = async (who: Someone, text: string, extra?: Extra): Promise<Message> => {
  const { body } = await send(who, text, extra)
  await jobs.drain()
  return body
}
const list = async (who = mai): Promise<Message[]> =>
  (await h.call(who.token, 'GET', `${base()}/messages`)).body.items
const room = async (who: Someone): Promise<Conversation> =>
  (await h.call(who.token, 'GET', '/v1/conversations')).body.items.find(
    ({ id }: Conversation) => id === channel,
  )
const enable = (who = owner, enabled = true) =>
  h.call(who.token, 'POST', `${base()}/topics-enabled`, { enabled })
const open = async (title: string, who = mai): Promise<Topic> =>
  (await h.call(who.token, 'POST', `${base()}/topics`, { title, icon: '📦' })).body
const until = async <T>(read: () => Promise<T>, ready: (value: T) => boolean): Promise<T> => {
  for (let i = 0; i < 200; i++) {
    const value = await read()
    if (ready(value)) return value
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('Chờ quá lâu')
}
const unreadOf = async (who: Someone) =>
  Object.fromEntries((await room(who)).topics.map(({ title, unread }) => [title, unread]))

describe('topic trong kênh', () => {
  it('chỉ quản lý bật được, có sẵn topic chung, ai cũng mở được topic mới', async () => {
    expect((await enable(mai)).status).toBe(403)
    const denied = await h.call(mai.token, 'POST', `${base()}/topics`, { title: 'Kho' })
    expect(denied.status).toBe(400)
    await say(owner, 'Tin cũ')
    expect((await enable()).body).toMatchObject({
      topicsEnabled: true,
      topics: [{ title: 'Chung', general: true }],
    })
    const topic = await open('Kho')
    expect(topic).toMatchObject({ title: 'Kho', icon: '📦', unread: 0, closed: false })
    const bad = await h.call(mai.token, 'POST', `${base()}/topics`, { title: 'x', icon: 'abc' })
    expect(bad.status).toBe(400)
    expect((await room(owner)).topics.map(({ title }) => title)).toEqual(['Chung', 'Kho'])
  })

  it('đếm tin chưa đọc riêng từng topic, và đọc topic này không mất tin của topic kia', async () => {
    await enable()
    const topic = await open('Kho')
    await say(owner, 'Chung 1')
    const root = await say(owner, 'Kho 1', { topicId: topic.id })
    const reply = await say(owner, 'Trong luồng', { threadId: root.id })
    expect([root.topicId, reply.topicId]).toEqual([topic.id, topic.id])
    expect(await unreadOf(mai)).toEqual({ Chung: 1, Kho: 2 })
    expect(await unreadOf(owner)).toEqual({ Chung: 0, Kho: 0 })

    const read = { seq: reply.seq, topicId: topic.id }
    await h.call(mai.token, 'POST', `${base()}/read`, read)
    expect(await unreadOf(mai)).toEqual({ Chung: 1, Kho: 0 })

    await enable(owner, false)
    const merged = await room(mai)
    expect(merged).toMatchObject({ topicsEnabled: false, topics: [] })
    expect(merged.lastReadSeq).toBe(merged.lastSeq)
    expect((await say(mai, 'Muộn', { topicId: topic.id })).topicId).toBeNull()
  })

  it('đóng thì chỉ quản lý nhắn được, xóa thì tin bên trong mất hẳn nội dung', async () => {
    await enable()
    const topic = await open('Kho')
    const inside = await say(mai, 'Bí mật kho', { topicId: topic.id })
    const path = `/v1/topics/${topic.id}`
    const other = await h.createUser('member')
    expect((await h.call(other.token, 'PATCH', path, { title: 'x' })).status).toBe(404)
    const change = { title: 'Kho 2', pinned: true, closed: true }
    expect((await h.call(mai.token, 'PATCH', path, change)).status).toBe(200)
    expect((await send(mai, 'x', { topicId: topic.id })).status).toBe(403)
    expect((await send(owner, 'x', { topicId: topic.id })).status).toBe(200)

    expect((await h.call(mai.token, 'DELETE', path)).status).toBe(200)
    expect((await room(mai)).topics.map(({ title }) => title)).toEqual(['Chung'])
    expect((await list()).find(({ id }) => id === inside.id)).toMatchObject({
      erased: true,
      text: '',
    })
    expect((await send(owner, 'x', { topicId: topic.id })).status).toBe(404)
    await eraseExpired(h.services)
    const [row] = await h.services.db
      .select()
      .from(messageTable)
      .where(eq(messageTable.id, inside.id))
    expect(row?.text).toBe('')
    const [general] = (await room(owner)).topics
    expect((await h.call(owner.token, 'DELETE', `/v1/topics/${general?.id}`)).status).toBe(400)
  })

  it('bot trả lời thẳng trong topic, có người chen vào thì trích dẫn câu hỏi', async () => {
    await enable()
    const topic = await open('Kho')
    const inTopic = { topicId: topic.id }
    await say(mai, '@Bot Kho còn bao nhiêu?', inTopic)
    const first = await hermes.waitForRun(0)
    expect(first.input).toContain('topic "Kho"')
    hermes.finish(first, 'completed', { output: 'Còn 300' })
    const answer = (await until(list, ({ length }) => length === 2))[1]
    expect(answer).toMatchObject({ topicId: topic.id, threadId: null, replyTo: null })

    // Trong topic mới có một người với một bot nên không phải gọi lại.
    const again = await say(mai, 'Trừ 200 đi', inTopic)
    const second = await hermes.waitForRun(1)
    expect(second.sessionId).toBe(first.sessionId)
    await say(owner, 'Để anh xem', inTopic)
    hermes.finish(second, 'completed', { output: 'Còn 100' })
    const last = (await until(list, ({ length }) => length === 5))[4]
    expect(last).toMatchObject({ topicId: topic.id, replyTo: { id: again.id } })
  })

  it('tắt báo một topic thì chỉ còn báo khi được gọi', async () => {
    await enable()
    const topic = await open('Kho')
    await h.call(mai.token, 'POST', `/v1/topics/${topic.id}/mute`, { muted: true })
    expect((await room(mai)).topics.find(({ id }) => id === topic.id)?.muted).toBe(true)
    const root = await say(mai, 'Hỏi', { topicId: topic.id })
    const told = async () => (await h.services.db.select().from(pushQueue)).length
    await say(owner, 'Đáp', { threadId: root.id })
    expect(await told()).toBe(0)
    await say(owner, 'Đáp lại', { topicId: topic.id, replyToId: root.id })
    expect(await told()).toBe(1)
  })
})

describe('trích dẫn', () => {
  it('kèm phần đầu của tin gốc, chỉ trong cùng cuộc trò chuyện', async () => {
    const root = await say(mai, 'Khách Hoa Sen cần 200 thùng')
    const reply = await say(owner, 'Ok em', { replyToId: root.id })
    expect(reply.replyTo).toMatchObject({
      id: root.id,
      seq: root.seq,
      sender: { name: mai.user.name },
      text: 'Khách Hoa Sen cần 200 thùng',
    })
    const other = await h.call(owner.token, 'POST', '/v1/conversations', { title: 'Khác' })
    const far = await h.call(owner.token, 'POST', `/v1/conversations/${other.body.id}/messages`, {
      text: 'x',
      replyToId: root.id,
    })
    expect(far.status).toBe(404)
  })

  it('trích dẫn tin của bot là giao việc cho bot đó, kèm nội dung được trích', async () => {
    await say(mai, '@Bot Kho còn bao nhiêu?')
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'Còn 300 thùng' })
    const answer = (await until(list, ({ length }) => length === 2))[1]
    await say(owner, 'Chắc không?', { replyToId: answer?.id ?? '' })
    const run = await hermes.waitForRun(1)
    expect(run.input).toContain('Replying to this message from Bot Kho:\nCòn 300 thùng')
  })
})

describe('bot thả cảm xúc', () => {
  const reactionsOf = async (id: string) =>
    (await list()).find((message) => message.id === id)?.reactions

  it('thả tim khi nhận việc, đổi thành like khi xong, gỡ ra khi lỗi', async () => {
    const ask = await say(mai, '@Bot Kho còn bao nhiêu?')
    expect(await reactionsOf(ask.id)).toEqual([
      { emoji: '❤️', users: [{ id: bot.id, name: 'Bot Kho' }] },
    ])
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'Còn 300' })
    await until(list, ({ length }) => length === 2)
    expect(await reactionsOf(ask.id)).toMatchObject([{ emoji: '👍' }])

    const next = await say(mai, '@Bot Kho kiểm lại')
    hermes.finish(await hermes.waitForRun(1), 'failed', { error: 'Hết hạn mức' })
    await until(
      () => reactionsOf(next.id),
      (value) => value?.length === 0,
    )
  })

  it('đổi được trong cài đặt bot', async () => {
    const path = `/v1/agents/${bot.id}`
    const change = { startReaction: '👀', doneReaction: null }
    expect((await h.call(owner.token, 'PATCH', path, change)).body).toMatchObject(change)
    const ask = await say(mai, '@Bot Kho còn bao nhiêu?')
    hermes.finish(await hermes.waitForRun(0), 'completed', { output: 'Còn 300' })
    await until(list, ({ length }) => length === 2)
    expect(await reactionsOf(ask.id)).toMatchObject([{ emoji: '👀' }])

    await h.call(owner.token, 'PATCH', path, { startReaction: null })
    const quiet = await say(mai, '@Bot Kho lần nữa')
    expect(await reactionsOf(quiet.id)).toEqual([])
  })
})
