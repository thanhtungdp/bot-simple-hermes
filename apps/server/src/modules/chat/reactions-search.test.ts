import type { Message } from '@simple/contracts'
import { files } from '@simple/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let mai: Someone
let stranger: Someone
let room: string

beforeAll(async () => {
  h = await createHarness()
  owner = await h.createUser()
  mai = await h.createUser('member')
  stranger = await h.createUser('owner')
  const { body } = await h.call(owner.token, 'POST', '/v1/conversations', {
    title: 'Kho',
    memberIds: [mai.user.id],
  })
  room = body.id
})
afterAll(() => h.close())

const say = async (text: string): Promise<Message> =>
  (await h.call(owner.token, 'POST', `/v1/conversations/${room}/messages`, { text })).body

describe('cảm xúc', () => {
  const react = (who: Someone, id: string, emoji: string, on = true) =>
    h.call(who.token, 'POST', `/v1/messages/${id}/reactions`, { emoji, on })

  it('thả, bấm lặp không trùng, gỡ, và có trong danh sách tin', async () => {
    const message = await say('Xong đơn Hoa Sen')
    await react(owner, message.id, '👍')
    await react(mai, message.id, '👍')
    await react(mai, message.id, '👍')
    const { body } = await react(mai, message.id, '🎉')
    expect(body.reactions).toMatchObject([
      { emoji: '👍', users: [{ id: owner.user.id }, { id: mai.user.id }] },
      { emoji: '🎉', users: [{ id: mai.user.id }] },
    ])
    await react(mai, message.id, '👍', false)

    const base = `/v1/conversations/${room}`
    const list = await h.call(mai.token, 'GET', `${base}/messages?limit=1`)
    expect(list.body.items[0].reactions.map((r: { emoji: string }) => r.emoji)).toEqual([
      '👍',
      '🎉',
    ])
    const since = await h.call(mai.token, 'GET', `${base}/reactions?fromSeq=${message.seq}`)
    expect(since.body.items).toMatchObject([{ messageId: message.id }])
    const later = await h.call(mai.token, 'GET', `${base}/reactions?fromSeq=${message.seq + 1}`)
    expect(later.body.items).toEqual([])
  })

  it('người ngoài và biểu tượng lạ bị từ chối', async () => {
    const message = await say('Riêng tư')
    expect((await react(stranger, message.id, '👍')).status).toBe(404)
    expect((await react(owner, message.id, '<script>')).status).toBe(400)
  })
})

describe('tìm tin nhắn', () => {
  const search = async (who: Someone, q: string, more = '') =>
    (await h.call(who.token, 'GET', `/v1/search?q=${encodeURIComponent(q)}${more}`)).body
      .items as Message[]

  it('không cần dấu, không cần đúng thứ tự, đủ mọi từ', async () => {
    const message = await say('Báo giá cửa cuốn Đại Phát 100% đã gửi')
    for (const q of ['bao gia', 'ĐẠI PHÁT', 'dai phat', 'phát báo', '100%', 'cuo']) {
      expect(
        (await search(mai, q)).map(({ id }) => id),
        q,
      ).toEqual([message.id])
    }
    expect(await search(mai, 'báo giá nhôm')).toEqual([])
    expect(await search(mai, '1_0')).toEqual([])
  })

  it('chỉ thấy tin ở nơi mình tham gia', async () => {
    expect(await search(stranger, 'bao gia')).toEqual([])
    const elsewhere = `&conversationId=${crypto.randomUUID()}`
    expect(await search(mai, 'bao gia', elsewhere)).toEqual([])
  })

  it('tìm theo tên file, không lặp tin, và xem tiếp trang sau', async () => {
    const first = await say('Hợp đồng số 1')
    const second = await say('Hợp đồng số 2')
    await h.services.db.insert(files).values(
      ['Hợp đồng A.pdf', 'Hợp đồng B.pdf'].map((name) => ({
        conversationId: room,
        messageId: second.id,
        name,
        mime: 'application/pdf',
        size: 1,
      })),
    )
    expect((await search(mai, 'hop dong')).map(({ id }) => id)).toEqual([second.id, first.id])
    expect((await search(mai, 'dong b.pdf')).map(({ id }) => id)).toEqual([second.id])
    const next = await search(mai, 'hop dong', `&limit=1&before=${second.id}`)
    expect(next.map(({ id }) => id)).toEqual([first.id])
  })
})

describe('chữ tin nhắn', () => {
  it('lưu theo tài khoản, cỡ lạ bị từ chối', async () => {
    const reading = { size: 24, font: 'lexend', bold: true, clear: true }
    expect((await h.call(mai.token, 'GET', '/v1/me')).body.reading.size).toBe(17)
    expect((await h.call(mai.token, 'POST', '/v1/me/reading', reading)).status).toBe(200)
    expect((await h.call(mai.token, 'GET', '/v1/me')).body.reading).toEqual(reading)
    const wrong = await h.call(mai.token, 'POST', '/v1/me/reading', { ...reading, size: 90 })
    expect(wrong.status).toBe(400)
  })
})
