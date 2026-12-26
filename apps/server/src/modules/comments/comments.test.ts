import type { Agent, Message } from '@simple/contracts'
import {
  agentRuns,
  conversations,
  permissionGroupMembers,
  permissionGroups,
  pushQueue,
} from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { MOCK_KEY, type MockHermes, startMockHermes } from '../../../test/mock-hermes'
import { createShop, type Shop } from '../../../test/tables-kit'
import { createJobs, type Jobs } from '../../jobs'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let hermes: MockHermes
let jobs: Jobs
let owner: Someone
let mai: Someone
let outsider: Someone
let shop: Shop
let bot: Agent
let record: string
let path: string

const share = (groups: object[], agents: object[]) =>
  shop.ok('PATCH', `/v1/bases/${shop.base.id}/access`, { groups, agents })
const comment = (who: Someone, text: string, more: object = {}) =>
  h.call(who.token, 'POST', path, { text, ...more })
const comments = async (who: Someone) => (await h.call(who.token, 'GET', path)).body

beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  await h.services.db.delete(agentRuns)
  hermes = await startMockHermes()
  jobs = createJobs(h.services, h.log)
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  outsider = await h.createUser('member')
  shop = await createShop(h, owner.token)
  const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
    name: 'Máy chủ',
    baseUrl: hermes.url,
    login: { method: 'key', key: MOCK_KEY },
  })
  const look = { serverId: body.server.id, color: '#FF9A4D', shape: 'round' }
  bot = (await h.call(owner.token, 'POST', '/v1/agents', { ...look, name: 'Bot Đơn' })).body
  await h.call(owner.token, 'POST', '/v1/agents', { ...look, name: 'Bot Ngoài' })
  const [row] = await shop.add(shop.orders.id, [{ 'Mã đơn': 'DH-77', 'Giá trị': '5 triệu' }])
  record = row?.id ?? ''
  path = `/v1/tables/${shop.orders.id}/records/${record}/comments`
  const { db } = h.services
  const [group] = await db
    .insert(permissionGroups)
    .values({ name: `Kho ${crypto.randomUUID()}`, permissions: ['data.read'] })
    .returning()
  const groupId = group?.id ?? ''
  await db.insert(permissionGroupMembers).values({ groupId, userId: mai.user.id })
  await share([{ id: groupId, level: 'read' }], [{ id: bot.id, level: 'edit' }])
})
afterAll(async () => {
  await jobs.close()
  hermes.close()
  await h.close()
})

describe('bình luận của một dòng', () => {
  it('đọc được bởi người xem được bộ dữ liệu, không lẫn vào danh sách chat', async () => {
    expect(await comments(mai)).toEqual({ items: [], count: 0 })
    expect((await comment(owner, 'Khách giục giao')).status).toBe(200)
    expect(await comments(mai)).toMatchObject({ count: 1, items: [{ text: 'Khách giục giao' }] })
    expect((await h.call(outsider.token, 'GET', path)).status).toBe(404)
    expect((await comment(outsider, 'Thử')).status).toBe(404)

    const listed = (await h.call(owner.token, 'GET', '/v1/conversations')).body.items
    expect(listed.some((item: { record: unknown }) => item.record)).toBe(false)
    const found = await h.call(owner.token, 'GET', '/v1/messages/search?q=giục')
    expect(JSON.stringify(found.body)).not.toContain('Khách giục giao')
  })

  it('mở như một cuộc trò chuyện, kèm đúng người và bot gọi được', async () => {
    const { body: room } = await h.call(mai.token, 'POST', `${path}/open`, {})
    expect(room).toMatchObject({ title: 'DH-77', record: { tableId: shop.orders.id, id: record } })
    expect(room.agents.map((agent: Agent) => agent.name)).toEqual(['Bot Đơn'])
    const members = (await h.call(mai.token, 'GET', `/v1/conversations/${room.id}/members`)).body
    const ids = members.items.map(({ id }: { id: string }) => id)
    expect(ids).toEqual(expect.arrayContaining([owner.user.id, mai.user.id]))
    expect(ids).not.toContain(outsider.user.id)
    const url = `/v1/conversations/${room.id}/messages`
    expect((await h.call(mai.token, 'POST', url, { text: 'Em xem rồi' })).status).toBe(200)
    expect((await h.call(outsider.token, 'GET', url)).status).toBe(404)
    // Không biến phần bình luận thành kênh được.
    const invite = await h.call(owner.token, 'POST', `/v1/conversations/${room.id}/members`, {
      addUserIds: [outsider.user.id],
    })
    expect(invite.status).toBe(400)
  })

  it('gọi bot thì bot biết nội dung dòng và trả lời ngay trong bình luận', async () => {
    const { body: ask } = await comment(owner, '@Bot Đơn đơn này giá bao nhiêu')
    expect(ask.mentions).toMatchObject([{ kind: 'agent', name: 'Bot Đơn' }])
    // Bot chưa được cấp bộ dữ liệu thì tên chỉ là chữ thường.
    expect((await comment(owner, '@Bot Ngoài ơi')).body.mentions).toEqual([])
    await jobs.drain()
    const run = await hermes.waitForRun(0)
    for (const part of ['DH-77', '5000000', shop.orders.id, record, 'đơn này giá bao nhiêu']) {
      expect(run.input).toContain(part)
    }
    expect(run.input).toContain('simple_run: "')
    hermes.finish(run, 'completed', { output: 'Đơn này 5 triệu' })
    let last: Message | undefined
    for (let i = 0; i < 200 && last?.sender.kind !== 'agent'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20))
      last = (await comments(owner)).items.at(-1)
    }
    expect(last).toMatchObject({ text: 'Đơn này 5 triệu', threadId: null })
  })

  it('người được gọi tên nhận thông báo', async () => {
    const { db } = h.services
    const an = await h.createUser('admin')
    // Mọi người trong bộ kiểm thử trùng tên, nên đổi tên cho dễ gọi.
    await h.call(an.token, 'PATCH', '/v1/me', { name: 'Chị Thu Kho' })
    const { body } = await comment(owner, '@Chị Thu Kho xem giúp')
    expect(body.mentions).toMatchObject([{ kind: 'user', id: an.user.id }])
    await jobs.drain()
    const queued = await db.select().from(pushQueue).where(eq(pushQueue.refId, body.id))
    expect(queued.map(({ userId }) => userId)).toContain(an.user.id)
  })

  it('thu quyền là không đọc được nữa, kể cả qua đường chat', async () => {
    const { body: room } = await h.call(mai.token, 'POST', `${path}/open`, {})
    const url = `/v1/conversations/${room.id}/messages`
    await share([], [])
    expect((await h.call(mai.token, 'GET', url)).status).toBe(404)
    expect((await h.call(mai.token, 'GET', path)).status).toBe(404)
    expect((await h.call(owner.token, 'GET', url)).status).toBe(200)
  })

  it('xóa hẳn dòng thì xóa luôn bình luận', async () => {
    const mine = () =>
      h.services.db.select().from(conversations).where(eq(conversations.recordId, record))
    expect(await mine()).toHaveLength(1)
    await shop.ok('POST', `/v1/tables/${shop.orders.id}/records/delete`, { ids: [record] })
    expect((await h.call(owner.token, 'GET', path)).status).toBe(404)
    await jobs.emptyTrash(new Date(Date.now() + 60_000))
    expect(await mine()).toHaveLength(0)
  })
})
