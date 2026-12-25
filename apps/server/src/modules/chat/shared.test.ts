import type { Conversation, SharedFile, SharedLink } from '@simple/contracts'
import { files, listen } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { LIVE_CHANNEL } from '../../platform/live'

type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let mai: Someone
let room: Conversation

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

beforeEach(async () => {
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  room = (
    await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Hồ sơ',
      memberIds: [mai.user.id],
    })
  ).body
})

const base = () => `/v1/conversations/${room.id}`
const say = async (who: Someone, body: object) =>
  (await h.call(who.token, 'POST', `${base()}/messages`, { ...body })).body

async function sendFile(who: Someone, name: string, mime = 'application/octet-stream') {
  const uploaded = await h.app.inject({
    method: 'POST',
    url: `${base()}/files?name=${encodeURIComponent(name)}`,
    headers: { authorization: `Bearer ${who.token}`, 'content-type': 'application/octet-stream' },
    payload: Buffer.from('nội dung'),
  })
  const { id } = uploaded.json()
  await h.services.db.update(files).set({ mime }).where(eq(files.id, id))
  return say(who, { fileIds: [id] })
}

describe('kho lưu trữ', () => {
  const names = async (query: string) =>
    (await h.call(mai.token, 'GET', `${base()}/files?${query}`)).body.items.map(
      ({ file }: SharedFile) => file.name,
    )

  it('lọc file theo loại, tên, người gửi và ngày', async () => {
    await sendFile(owner, 'Báo giá Hoa Sen.PDF')
    await sendFile(mai, 'Công nợ tháng 12.xlsx')
    await sendFile(mai, 'Giới thiệu.mp4', 'video/mp4')
    expect(await names('kind=file')).toEqual(['Công nợ tháng 12.xlsx', 'Báo giá Hoa Sen.PDF'])
    expect(await names('kind=image')).toEqual(['Giới thiệu.mp4'])
    expect(await names('kind=file&type=pdf')).toEqual(['Báo giá Hoa Sen.PDF'])
    expect(await names('kind=file&search=hoa+bao')).toEqual(['Báo giá Hoa Sen.PDF'])
    expect(await names(`kind=file&senderId=${mai.user.id}`)).toEqual(['Công nợ tháng 12.xlsx'])
    const tomorrow = encodeURIComponent(new Date(Date.now() + 86_400_000).toISOString())
    expect(await names(`kind=file&since=${tomorrow}`)).toEqual([])
  })

  it('lọc link và cho biết tin chứa nó nằm ở luồng nào', async () => {
    const root = await say(owner, { text: 'Xem https://simple.test/a' })
    await say(mai, { text: 'Và https://khac.test/b', threadId: root.id })
    const { items } = (await h.call(mai.token, 'GET', `${base()}/links?search=khac`)).body
    expect(items.map(({ url, threadId }: SharedLink) => ({ url, threadId }))).toEqual([
      { url: 'https://khac.test/b', threadId: root.id },
    ])
  })
})

describe('tệp của mọi cuộc trò chuyện', () => {
  const mine = async (who: Someone, path: string) =>
    (await h.call(who.token, 'GET', path)).body.items

  it('gộp mọi nơi đang tham gia, mới nhất trước, chia trang được, không lộ nơi khác', async () => {
    await sendFile(owner, 'Một.pdf')
    const first = room
    room = (await h.call(owner.token, 'POST', '/v1/conversations', { title: 'Riêng' })).body
    await sendFile(owner, 'Hai.pdf')
    await say(owner, { text: 'Chỉ mình tôi https://rieng.test/x' })
    const all: SharedFile[] = await mine(owner, '/v1/files?kind=file')
    expect(all.map(({ file, conversationId }) => [file.name, conversationId])).toEqual([
      ['Hai.pdf', room.id],
      ['Một.pdf', first.id],
    ])
    const next = await mine(owner, `/v1/files?kind=file&limit=1&before=${all[0]?.file.id}`)
    expect(next.map(({ file }: SharedFile) => file.name)).toEqual(['Một.pdf'])
    expect(await mine(mai, '/v1/files?kind=file')).toHaveLength(1)
    expect(await mine(mai, '/v1/links')).toEqual([])
    expect(await mine(owner, '/v1/links')).toMatchObject([
      { url: 'https://rieng.test/x', conversationId: room.id },
    ])
  })

  it('tìm được theo tên người gửi, và để riêng tin thoại', async () => {
    const { id } = (await sendFile(mai, 'Công nợ.xlsx')).files[0]
    const [word] = mai.user.name.split(' ')
    const search = `/v1/files?kind=file&search=${encodeURIComponent(`${word} no`)}`
    expect(await mine(owner, search)).toHaveLength(1)
    await h.services.db.update(files).set({ duration: 4 }).where(eq(files.id, id))
    expect(await mine(owner, search)).toEqual([])
  })
})

describe('hình nền', () => {
  it('chọn chung một kiểu, chọn riêng cho từng nơi, không ảnh hưởng người khác', async () => {
    const wallpaperOf = async ({ token }: Someone) =>
      (await h.call(token, 'GET', '/v1/conversations')).body.items[0].wallpaper
    await h.call(mai.token, 'POST', '/v1/me/wallpaper', { wallpaper: 'waves' })
    expect((await h.call(mai.token, 'GET', '/v1/me')).body.wallpaper).toBe('waves')
    const url = `${base()}/preferences`
    expect((await h.call(mai.token, 'POST', url, { wallpaper: 'mint' })).status).toBe(200)
    expect(await wallpaperOf(mai)).toBe('mint')
    expect(await wallpaperOf(owner)).toBeNull()
    await h.call(mai.token, 'POST', url, { wallpaper: null })
    expect(await wallpaperOf(mai)).toBeNull()
  })
})

it('báo đang gõ cho cả phòng, không ghi nhật ký, người ngoài không báo được', async () => {
  const heard: string[] = []
  let ready = () => {}
  const listening = new Promise<void>((resolve) => {
    ready = resolve
  })
  const listener = listen(inject('databaseUrl'), LIVE_CHANNEL, {
    onNotify: (payload) => heard.push(payload),
    onReady: ready,
    onError: () => {},
  })
  await listening
  const root = await say(owner, { text: 'Mở đầu' })
  const typing = (who: Someone) =>
    h.call(who.token, 'POST', `${base()}/typing`, { threadId: root.id })
  expect((await typing(mai)).status).toBe(200)
  const stranger = await h.createUser('owner')
  expect((await typing(stranger)).status).toBe(404)
  await expect
    .poll(() => heard.map((item) => JSON.parse(item)).filter(({ type }) => type === 'typing'))
    .toEqual([
      {
        type: 'typing',
        conversationId: room.id,
        threadId: root.id,
        topicId: null,
        user: { id: mai.user.id, name: expect.any(String) },
      },
    ])
  await listener.close()
})
