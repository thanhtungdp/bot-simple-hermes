import type { FileInfo, Message } from '@simple/contracts'
import { files } from '@simple/db'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { removeUnsentFiles } from './file-store'

let h: Harness
let token: string
let room: string

beforeAll(async () => {
  h = await createHarness({ MAX_FILE_MB: '1' })
  token = (await h.createUser()).token
  room = (await h.call(token, 'POST', '/v1/conversations', { title: 'Kho' })).body.id
})
afterAll(() => h.close())

const upload = (name: string, mime: string, payload: Buffer, who = token) =>
  h.app.inject({
    method: 'POST',
    url: `/v1/conversations/${room}/files?name=${encodeURIComponent(name)}`,
    headers: { authorization: `Bearer ${who}`, 'content-type': mime },
    payload,
  })
const content = (id: string, query = '', headers = {}, who = token) =>
  h.app.inject({
    url: `/v1/files/${id}/content${query}`,
    headers: { authorization: `Bearer ${who}`, ...headers },
  })
const send = (body: object, who = token) =>
  h.call(who, 'POST', `/v1/conversations/${room}/messages`, body as never)

it('tải lên, gửi kèm tin rồi xem lại, kể cả đọc từng đoạn', async () => {
  const file: FileInfo = (
    await upload('báo giá.pdf', 'application/pdf', Buffer.from('0123456789'))
  ).json()
  expect(file).toMatchObject({ name: 'báo giá.pdf', size: 10, hasPreview: false })

  const { body } = await send({ fileIds: [file.id] })
  expect(body.files).toEqual([file])
  const list = await h.call(token, 'GET', `/v1/conversations/${room}/messages`)
  expect(list.body.items.at(-1).files).toEqual([file])
  const [conversation] = (await h.call(token, 'GET', '/v1/conversations')).body.items
  expect((conversation.lastMessage as Message).files).toEqual([file])

  const whole = await content(file.id)
  expect(whole.body).toBe('0123456789')
  expect(whole.headers['content-disposition']).toMatch(/^inline; .*b%C3%A1o%20gi%C3%A1\.pdf$/)
  const part = await content(file.id, '', { range: 'bytes=2-4' })
  expect([part.statusCode, part.body, part.headers['content-range']]).toEqual([
    206,
    '234',
    'bytes 2-4/10',
  ])
})

it('ảnh có bản thu nhỏ và kích thước', async () => {
  const image = await sharp({
    create: { width: 1920, height: 1080, channels: 3, background: '#2CC4B0' },
  })
    .jpeg()
    .toBuffer()
  const file: FileInfo = (await upload('a.jpg', 'image/jpeg', image)).json()
  expect(file).toMatchObject({ width: 960, height: 540, hasPreview: true })
  expect((await content(file.id, '?preview=true')).headers['content-type']).toBe('image/webp')
})

it('ảnh hỏng vẫn gửi được như file thường', async () => {
  const file: FileInfo = (
    await upload('hong.png', 'image/png', Buffer.from('không phải ảnh'))
  ).json()
  expect(file.hasPreview).toBe(false)
})

it('trang web và SVG chỉ được tải về, không mở trong app', async () => {
  for (const mime of ['text/html', 'image/svg+xml']) {
    const file: FileInfo = (await upload('x', mime, Buffer.from('<script>'))).json()
    const { headers } = await content(file.id)
    expect(headers['content-disposition']).toMatch(/^attachment/)
    expect(headers['content-security-policy']).toContain('sandbox')
  }
})

it('người ngoài không tải lên, không xem và không gửi được file của người khác', async () => {
  const stranger = (await h.createUser('member')).token
  const file: FileInfo = (await upload('bí mật.txt', 'text/plain', Buffer.from('x'))).json()
  expect((await upload('a', 'text/plain', Buffer.from('x'), stranger)).statusCode).toBe(404)
  expect((await content(file.id, '', {}, stranger)).statusCode).toBe(404)
  const other = (await h.call(stranger, 'POST', '/v1/conversations', { title: 'Khác' })).body.id
  const stolen = await h.call(stranger, 'POST', `/v1/conversations/${other}/messages`, {
    text: 'a',
    fileIds: [file.id],
  })
  expect(stolen.status).toBe(400)
})

it('từ chối file quá lớn, file rỗng và tin trống', async () => {
  expect((await upload('to.bin', 'a/b', Buffer.alloc(1024 * 1024 + 1))).statusCode).toBe(400)
  expect((await upload('0', 'a/b', Buffer.alloc(0))).statusCode).toBe(400)
  expect((await send({ text: '  ' })).status).toBe(400)
})

it('dọn file tải lên mà quá một ngày chưa gửi', async () => {
  const old: FileInfo = (await upload('cũ.txt', 'text/plain', Buffer.from('x'))).json()
  const fresh: FileInfo = (await upload('mới.txt', 'text/plain', Buffer.from('x'))).json()
  await h.services.db
    .update(files)
    .set({ createdAt: new Date(Date.now() - 2 * 86_400_000) })
    .where(eq(files.id, old.id))
  await removeUnsentFiles(h.services)
  expect((await content(old.id)).statusCode).toBe(404)
  expect((await content(fresh.id)).statusCode).toBe(200)
})
