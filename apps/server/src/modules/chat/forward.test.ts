import type { FileInfo, Message } from '@simple/contracts'
import { agentRuns, files, messages as messageTable } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  MOCK_LOGIN,
  startMockDashboard,
} from '../../../../../packages/agent-hermes/src/dashboard/mock-dashboard'
import { createHarness, type Harness } from '../../../test/harness'
import { createJobs } from '../../jobs'
import { eraseExpired } from './expiry'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let an: Someone
let mai: Someone
let from: string
let to: string

const newRoom = async (who: Someone, title: string, memberIds: string[] = []) =>
  (await h.call(who.token, 'POST', '/v1/conversations', { title, memberIds })).body.id as string
const send = async (who: Someone, room: string, body: object): Promise<Message> =>
  (await h.call(who.token, 'POST', `/v1/conversations/${room}/messages`, body as never)).body
const list = async (who: Someone, room: string): Promise<Message[]> =>
  (await h.call(who.token, 'GET', `/v1/conversations/${room}/messages`)).body.items
const forward = (who: Someone, body: object) =>
  h.call(who.token, 'POST', '/v1/messages/forward', body as never)
const upload = async (who: Someone, room: string, name: string): Promise<FileInfo> =>
  (
    await h.app.inject({
      method: 'POST',
      url: `/v1/conversations/${room}/files?name=${name}`,
      headers: { authorization: `Bearer ${who.token}`, 'content-type': 'text/plain' },
      payload: Buffer.from('noi dung'),
    })
  ).json()
const read = (who: Someone, id: string) =>
  h.app.inject({
    url: `/v1/files/${id}/content`,
    headers: { authorization: `Bearer ${who.token}` },
  })
const expire = async (id: string) => {
  await h.services.db
    .update(messageTable)
    .set({ expiresAt: new Date(0) })
    .where(eq(messageTable.id, id))
  await eraseExpired(h.services)
}

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())
beforeEach(async () => {
  an = await h.createUser('member')
  mai = await h.createUser('member')
  from = await newRoom(an, 'Kho')
  to = await newRoom(an, 'Kinh doanh', [mai.user.id])
})

describe('chuyển tiếp', () => {
  it('sang nhóm và người, kèm file và lời nhắn, gửi lại cùng mã thì không bị hai lần', async () => {
    const file = await upload(an, from, 'bao-gia.txt')
    const root = await send(an, from, { text: 'Báo giá mới', fileIds: [file.id] })
    const direct = (await h.call(an.token, 'POST', `/v1/users/${mai.user.id}/conversation`)).body.id
    const body = {
      messageId: root.id,
      conversationIds: [to, direct],
      note: 'Em xem nhé',
      clientId: crypto.randomUUID(),
    }
    expect((await forward(an, body)).body.messages).toHaveLength(4)
    expect((await forward(an, body)).body.messages).toHaveLength(4)
    for (const room of [to, direct]) {
      const [copy, note, ...rest] = await list(mai, room)
      expect(rest).toEqual([])
      expect(copy).toMatchObject({
        text: 'Báo giá mới',
        sender: { id: an.user.id },
        forwardedFrom: { kind: 'user', id: an.user.id, name: an.user.name },
        files: [{ name: 'bao-gia.txt', size: 8 }],
      })
      expect(note).toMatchObject({ text: 'Em xem nhé', replyTo: { id: copy?.id } })
      expect((await read(mai, copy?.files[0]?.id ?? '')).body).toBe('noi dung')
    }
    // Người nhận không vì thế mà xem được file ở nơi cũ.
    expect((await read(mai, file.id)).statusCode).toBe(404)
  })

  it('giữ tên người viết đầu tiên, và không gọi lại những ai được @ trong tin gốc', async () => {
    const root = await send(mai, to, { text: `@${an.user.name} xem giúp` })
    expect(root.mentions).toHaveLength(1)
    const third = await newRoom(an, 'Ban giám đốc', [mai.user.id])
    const [first] = (await forward(an, { messageId: root.id, conversationIds: [from] })).body
      .messages
    expect(first).toMatchObject({ mentions: [], forwardedFrom: { id: mai.user.id } })
    const [second] = (await forward(an, { messageId: first.id, conversationIds: [third] })).body
      .messages
    expect(second.forwardedFrom.id).toBe(mai.user.id)
  })

  it('chỉ một file thì không kèm chữ của tin', async () => {
    const [a, b] = [await upload(an, from, 'a.txt'), await upload(an, from, 'b.txt')]
    await send(an, from, { text: 'Hai file', fileIds: [a.id, b.id] })
    const { body } = await forward(an, { fileId: b.id, conversationIds: [to] })
    expect(body.messages).toMatchObject([{ text: '', files: [{ name: 'b.txt' }] }])
  })

  it('tin gốc bị xóa thì bản chuyển tiếp vẫn còn, bản cuối mất thì nội dung mới mất', async () => {
    const file = await upload(an, from, 'a.txt')
    const root = await send(an, from, { fileIds: [file.id] })
    const { body } = await forward(an, { messageId: root.id, conversationIds: [to] })
    const [copy] = body.messages as Message[]
    await expire(root.id)
    expect((await read(an, file.id)).statusCode).toBe(404)
    expect((await read(mai, copy?.files[0]?.id ?? '')).body).toBe('noi dung')
    const again = await forward(an, { messageId: copy?.id, conversationIds: [from] })
    const last = again.body.messages[0] as Message
    await expire(copy?.id ?? '')
    expect((await read(an, last.files[0]?.id ?? '')).body).toBe('noi dung')
    const stored = async () => {
      for await (const { key } of h.services.storage.list()) {
        if (key === `files/${file.id}`) return true
      }
      return false
    }
    expect(await stored()).toBe(true)
    await expire(last.id)
    expect(await stored()).toBe(false)
  })

  it('từ chối nơi không ở trong, tin không xem được, tin đã xóa và file chờ duyệt', async () => {
    const root = await send(an, from, { text: 'Riêng' })
    const others = await newRoom(mai, 'Riêng của Mai')
    const status = async (who: Someone, body: object) => (await forward(who, body)).status
    expect(await status(an, { messageId: root.id, conversationIds: [to, others] })).toBe(404)
    expect(await list(an, to)).toEqual([])
    expect(await status(mai, { messageId: root.id, conversationIds: [to] })).toBe(404)
    expect(await status(an, { conversationIds: [to] })).toBe(400)

    const file = await upload(an, from, 'a.txt')
    expect(await status(an, { fileId: file.id, conversationIds: [to] })).toBe(404)
    const waiting = await send(an, from, { fileIds: [file.id] })
    await h.services.db
      .update(messageTable)
      .set({ reviewStatus: 'waiting' })
      .where(eq(messageTable.id, waiting.id))
    expect(await status(an, { messageId: waiting.id, conversationIds: [to] })).toBe(403)
    expect(await status(an, { fileId: file.id, conversationIds: [to] })).toBe(403)

    await expire(root.id)
    expect(await status(an, { messageId: root.id, conversationIds: [to] })).toBe(400)
    const copies = await h.services.db.select().from(files).where(eq(files.conversationId, to))
    expect(copies).toEqual([])
  })
})

it('chuyển cho bot: có lời nhắn thì bot chỉ làm một lượt, và nhận cả file của tin được chuyển', async () => {
  await h.services.db.delete(agentRuns)
  const hermes = await startMockDashboard()
  const jobs = createJobs(h.services, h.log)
  try {
    const owner = await h.createUser('owner')
    const { body } = await h.call(owner.token, 'POST', '/v1/agent-servers', {
      name: 'Máy chủ',
      baseUrl: hermes.url,
      login: MOCK_LOGIN,
    })
    const { body: bot } = await h.call(owner.token, 'POST', '/v1/agents', {
      serverId: body.server.id,
      name: 'Bot Kho',
      color: '#FF9A4D',
      shape: 'round',
    })
    const chat = (await h.call(an.token, 'POST', `/v1/agents/${bot.id}/conversation`)).body.id
    const file = await upload(mai, to, 'don-hang.txt')
    const root = await send(mai, to, { text: 'Khách cần 200 thùng', fileIds: [file.id] })
    await forward(an, { messageId: root.id, conversationIds: [chat], note: 'Còn đủ hàng không?' })
    await jobs.drain()
    const input = String((await hermes.called('prompt.submit')).text)
    expect(input).toContain(`message from ${mai.user.name}:\nKhách cần 200 thùng`)
    expect(input).toContain('Còn đủ hàng không?')
    expect(input).toContain('@file:attachments/don-hang.txt')
    expect(await h.services.db.select().from(agentRuns)).toHaveLength(1)

    await forward(an, { messageId: root.id, conversationIds: [chat] })
    await jobs.drain()
    expect(await h.services.db.select().from(agentRuns)).toHaveLength(2)
  } finally {
    await jobs.close()
    hermes.close()
  }
})
