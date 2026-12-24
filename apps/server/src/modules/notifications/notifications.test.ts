import type { Conversation, Message } from '@simple/contracts'
import {
  agentRuns,
  agentServers,
  agents,
  approvals,
  pushQueue,
  pushSubscriptions,
  sessions,
  users,
} from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { type Browser, createBrowser } from '../../../test/push-receiver'
import { appendEvent } from '../../platform/outbox'
import { isPushEndpoint } from './push-hosts'

type Someone = Awaited<ReturnType<Harness['createUser']>> & { browser: Browser }

let h: Harness
let owner: Someone
let mai: Someone
let channel: Conversation
let status = 201
const sent: { url: string; headers: Headers; body: Uint8Array }[] = []

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const join = async (role: 'owner' | 'member'): Promise<Someone> => {
  const person = await h.createUser(role)
  const browser = createBrowser()
  const [session] = await h.services.db
    .insert(sessions)
    .values({
      userId: person.user.id,
      token: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 60_000),
    })
    .returning()
  if (!session) throw new Error('Không tạo được phiên')
  await h.services.db
    .insert(pushSubscriptions)
    .values({ ...browser.subscription, sessionId: session.id })
  return { ...person, browser }
}

beforeEach(async () => {
  // Lượt chạy dở của file kiểm thử trước sẽ gọi ra ngoài và lẫn vào danh sách đã gửi.
  await h.services.db.delete(agentRuns)
  await h.jobs.drain()
  // Người của bài trước cũng là quản trị, để lại thì họ cũng nhận yêu cầu duyệt.
  await h.services.db.delete(pushQueue)
  await h.services.db.delete(pushSubscriptions)
  sent.length = 0
  status = 201
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push({ url, headers: new Headers(init.headers), body: init.body as Uint8Array })
    return new Response(null, { status })
  })
  owner = await join('owner')
  mai = await join('member')
  channel = (
    await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Kho',
      memberIds: [mai.user.id],
    })
  ).body
})
afterEach(() => vi.unstubAllGlobals())

const say = async (who: Someone, text: string, threadId?: string): Promise<Message> =>
  (await h.call(who.token, 'POST', `/v1/conversations/${channel.id}/messages`, { text, threadId }))
    .body

/** Bỏ qua mấy giây chờ đọc rồi gửi. */
const flush = async () => {
  await h.jobs.drain()
  await h.services.db.update(pushQueue).set({ sendAfter: new Date() })
  await h.jobs.push()
}
const inbox = ({ browser }: Someone) =>
  sent
    .filter(({ url }) => url === browser.subscription.endpoint)
    .map(({ body }) => browser.read(body))

/** Bot đang làm dở một việc của người này trong kênh. */
async function startRun(who: Someone, approver: 'managers' | 'requester' = 'managers') {
  const { db } = h.services
  const [server] = await db
    .insert(agentServers)
    .values({ kind: 'hermes-api', name: 'Máy', baseUrl: 'http://127.0.0.1:1', credential: '' })
    .returning()
  const [agent] = await db
    .insert(agents)
    .values({
      serverId: server?.id ?? '',
      name: 'Bot Kho',
      color: 'cam',
      shape: 'round',
      approver,
    })
    .returning()
  const trigger = await say(who, 'Kiểm kho')
  const [run] = await db
    .insert(agentRuns)
    .values({
      conversationId: channel.id,
      agentId: agent?.id ?? '',
      triggerMessageId: trigger.id,
      threadId: trigger.id,
      lane: trigger.id,
      requestedBy: who.user.id,
      status: 'waiting',
    })
    .returning()
  if (!run) throw new Error('Không tạo được lượt chạy')
  const base = { runId: run.id, conversationId: channel.id, agentId: run.agentId }
  return { run, base, url: `/c/${channel.id}/t/${trigger.id}` }
}

async function ask(who: Someone, approver: 'managers' | 'requester') {
  const { run, base, url } = await startRun(who, approver)
  const [approval] = await h.services.db
    .insert(approvals)
    .values({
      runId: run.id,
      kind: 'approval',
      externalId: 'p1',
      context: {},
      title: 'Xóa file cũ',
      choices: ['once', 'deny'],
    })
    .returning()
  const approvalId = approval?.id ?? ''
  await h.services.db.transaction((tx) =>
    appendEvent(tx, 'approval.requested', { ...base, approvalId, title: 'Xóa file cũ' }, run.id),
  )
  return { approvalId, url }
}

describe('ai được báo', () => {
  it('trong kênh chỉ báo người được gọi và người trong chủ đề, bằng nội dung đã mã hóa', async () => {
    const root = await say(owner, 'Chào cả nhà')
    await flush()
    expect(sent).toHaveLength(0)

    await say(mai, 'Em **xong** rồi', root.id)
    await flush()
    const url = `/c/${channel.id}/t/${root.id}`
    expect(inbox(owner)).toEqual([{ title: 'Anh Tùng · Kho', body: 'Em xong rồi', url, tag: url }])
    expect(inbox(mai)).toEqual([])
    const [first] = sent
    const vapid = owner.browser.readVapid(first?.headers.get('authorization') ?? '')
    expect(vapid).toMatchObject({
      valid: true,
      claims: { aud: 'https://fcm.googleapis.com', sub: 'https://simple.test' },
    })
    const { body } = await h.call(owner.token, 'GET', '/v1/push/key')
    expect(body.publicKey).toBe(vapid.key)
  })

  it('đã đọc hoặc đã rời kênh thì thôi', async () => {
    await h.services.db.update(users).set({ name: 'Mai' }).where(eq(users.id, mai.user.id))
    const message = await say(owner, '@Mai xem giúp anh')
    await h.jobs.drain()
    expect(await h.services.db.select().from(pushQueue)).toHaveLength(1)
    await h.jobs.push()
    expect(sent).toHaveLength(0)
    await h.call(mai.token, 'POST', `/v1/conversations/${channel.id}/read`, { seq: message.seq })
    await flush()
    expect(sent).toHaveLength(0)

    await say(owner, '@Mai xem tiếp')
    await h.jobs.drain()
    await h.call(owner.token, 'POST', `/v1/conversations/${channel.id}/members`, {
      removeUsers: [mai.user.id],
    })
    await flush()
    expect(sent).toHaveLength(0)
  })

  it('việc hỏng thì báo người giao việc, theo ngôn ngữ của họ', async () => {
    await h.services.db.update(users).set({ locale: 'en' }).where(eq(users.id, mai.user.id))
    const { run, base, url } = await startRun(mai)
    await h.services.db.update(agentRuns).set({ status: 'failed' }).where(eq(agentRuns.id, run.id))
    await h.services.db.transaction((tx) =>
      appendEvent(tx, 'run.failed', { ...base, error: 'Hỏng' }, run.id),
    )
    await flush()
    expect(inbox(mai)).toMatchObject([{ title: 'Bot Kho', url }])
    expect(inbox(mai)[0].body).toMatch(/did not finish/)
    expect(inbox(owner)).toEqual([])
  })

  it('lệnh cần duyệt thì báo đúng người duyệt được', async () => {
    const managed = await ask(mai, 'managers')
    await flush()
    expect(inbox(owner)).toMatchObject([
      { title: 'Bot Kho cần duyệt', body: 'Xóa file cũ', url: managed.url },
    ])
    expect(inbox(mai)).toEqual([])

    sent.length = 0
    const own = await ask(mai, 'requester')
    await flush()
    expect(inbox(mai)).toMatchObject([{ url: own.url, tag: own.approvalId }])
    expect(inbox(owner)).toEqual([])
  })

  it('quản trị ở ngoài kênh thì mở trang duyệt chung, đã duyệt rồi thì không báo nữa', async () => {
    const boss = await join('owner')
    const { approvalId } = await ask(mai, 'managers')
    await flush()
    expect(inbox(boss)).toMatchObject([{ url: '/approvals' }])

    sent.length = 0
    const again = await ask(mai, 'managers')
    expect(again.approvalId).not.toBe(approvalId)
    await h.services.db.update(approvals).set({ decidedAt: new Date() })
    await flush()
    expect(sent).toHaveLength(0)
  })
})

describe('đăng ký máy nhận', () => {
  const test = (who: Someone) => h.call(who.token, 'POST', '/v1/push/test', {})

  it('trình duyệt đã gỡ thì xóa, lỗi tạm thời thì giữ', async () => {
    const left = () => h.services.db.$count(pushSubscriptions)
    status = 503
    await test(mai)
    await h.jobs.push()
    expect(await left()).toBe(2)
    status = 410
    await test(mai)
    await h.jobs.push()
    expect(await left()).toBe(1)
  })

  it('hết phiên đăng nhập là máy đó ngừng nhận, và log không lộ địa chỉ nhận', async () => {
    status = 500
    await test(mai)
    await h.jobs.push()
    expect(inbox(mai)).toHaveLength(1)
    expect(h.lines.join('')).not.toContain(mai.browser.subscription.endpoint)

    await h.services.db.delete(sessions).where(eq(sessions.userId, mai.user.id))
    await test(mai)
    await h.jobs.push()
    expect(inbox(mai)).toHaveLength(1)
  })

  it('khóa API không đăng ký được', async () => {
    const { subscription } = createBrowser()
    const { status } = await h.call(mai.token, 'POST', '/v1/push/subscribe', subscription)
    expect(status).toBe(403)
  })

  it('chỉ nhận địa chỉ của dịch vụ thông báo đã biết', () => {
    const allowed = [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://wns2-sg2p.notify.windows.com/w/?token=abc',
    ]
    const denied = [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/abc',
      'https://fcm.googleapis.com.ke-xau.test/abc',
      'https://ke-xau.test/push.apple.com',
      'https://xpush.apple.com/abc',
      'https://169.254.169.254/latest',
      'khong-phai-dia-chi',
    ]
    expect(allowed.filter(isPushEndpoint)).toEqual(allowed)
    expect(denied.filter(isPushEndpoint)).toEqual([])
  })
})
