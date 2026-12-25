import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createChatStore } from './chat-store'
import { ChatEngine } from './engine'
import { createServer, ME, PLACE, ROOM } from './fake-server'
import { openLocalDb } from './idb'
import type { LocalDb } from './local-db'
import { appendLive } from './merge'

let server: ReturnType<typeof createServer>
let db: LocalDb

const createEngine = () => new ChatEngine(server.api, db, createChatStore(), ME, () => {})
const texts = (engine: ChatEngine) =>
  (engine.store.getState().messages[ROOM] ?? []).map((m) => m.text)
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

beforeEach(async () => {
  server = createServer()
  db = await openLocalDb(crypto.randomUUID())
})

describe('đồng bộ', () => {
  it('máy chủ khôi phục bản cũ thì bỏ tin đã lưu trên máy', async () => {
    for (let i = 1; i <= 3; i++) server.post(`tin ${i}`)
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    server.messages.length = 1
    server.state.history = 'lan-khoi-phuc'
    await engine.sync()
    expect(texts(engine)).toEqual(['tin 1'])
    expect(await db.recentMessages(ROOM, 10)).toHaveLength(1)
  })

  it('tin hết hạn biến mất khỏi màn hình và khỏi máy, kể cả khi mất mạng', async () => {
    server.post('còn lại')
    server.post('bí mật').expiresAt = new Date(Date.now() + 50).toISOString()
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    server.state.offline = true
    await new Promise((resolve) => setTimeout(resolve, 60))
    const later = createEngine()
    await later.hydrate()
    await later.open(ROOM)
    expect(texts(later)).toEqual(['còn lại', ''])
    expect(later.store.getState().conversations[0]?.lastMessage?.erased).toBe(true)
    expect(JSON.stringify(await db.recentMessages(ROOM, 10))).not.toContain('bí mật')
    later.close()
  })

  it('mất mạng rồi có lại: không mất và không trùng tin', async () => {
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    server.state.offline = true
    engine.outbox.send(PLACE, 'viết lúc mất mạng')
    engine.outbox.send(PLACE, 'tin thứ hai')
    server.post('người khác gửi')
    await settle()
    expect(engine.store.getState().pending.map((p) => p.state)).toEqual(['waiting', 'waiting'])

    server.state.offline = false
    await engine.sync()
    await settle()
    expect(texts(engine)).toEqual(['người khác gửi', 'viết lúc mất mạng', 'tin thứ hai'])
    expect(engine.store.getState().pending).toEqual([])
  })

  it('gửi hỏng khi đường thời gian thực vẫn sống thì tự gửi lại', async () => {
    const engine = createEngine()
    const { store } = engine
    await engine.sync()
    store.setState({ link: 'online' })
    server.state.offline = true
    engine.outbox.send(PLACE, 'chờ chút')
    await vi.waitFor(() => expect(store.getState().pending[0]?.state).toBe('waiting'))
    server.state.offline = false
    await vi.waitFor(() => expect(server.messages).toHaveLength(1), 3000)
    engine.close()
  })

  it('máy chủ đã nhận nhưng câu trả lời bị mất: vẫn chỉ một tin', async () => {
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    server.state.loseReply = true
    engine.outbox.send(PLACE, 'chỉ một lần')
    await settle()
    server.state.loseReply = false
    await engine.sync()
    await settle()
    expect(texts(engine)).toEqual(['chỉ một lần'])
    expect(server.messages).toHaveLength(1)
    expect(engine.store.getState().pending).toEqual([])
  })

  it('đóng app khi chưa gửi được: mở lại vẫn còn và tự gửi', async () => {
    const first = createEngine()
    await first.sync()
    server.state.offline = true
    first.outbox.send(PLACE, 'đừng làm mất')
    await settle()

    server.state.offline = false
    const second = createEngine()
    await second.hydrate()
    await second.sync()
    await settle()
    expect(server.messages.map((m) => m.text)).toEqual(['đừng làm mất'])
  })

  it('file chờ gửi còn nguyên khi đóng app, mỗi file chỉ tải lên một lần', async () => {
    const first = createEngine()
    await first.sync()
    server.state.offline = true
    const file = first.files.add(new Blob(['a,b'], { type: 'text/csv' }), {
      name: 'gia.csv',
      width: null,
      height: null,
    })
    first.outbox.send(PLACE, '', [file])
    await settle()

    server.state.offline = false
    server.state.loseReply = true
    const second = createEngine()
    await second.hydrate()
    await second.sync()
    await settle()
    expect(second.store.getState().pending[0]?.files[0]?.uploadedId).toBe(server.uploads[0]?.id)
    server.state.loseReply = false
    await second.sync()
    await settle()
    expect(server.uploads).toHaveLength(1)
    expect(server.messages).toMatchObject([{ files: [{ name: 'gia.csv', size: 3 }] }])
    expect(second.store.getState()).toMatchObject({ pending: [], uploads: {} })
    expect(await db.blob(file.key)).toBeUndefined()
  })

  it('lỡ một tin ở giữa thì tự lấy bù', async () => {
    const engine = createEngine()
    await engine.sync()
    server.post('1')
    await engine.open(ROOM)
    server.post('2')
    engine.receive({ type: 'message', message: server.post('3') })
    await settle()
    expect(texts(engine)).toEqual(['1', '2', '3'])
  })

  it('mở lại kênh cũ thấy ngay từ bản trên máy', async () => {
    server.post('cũ')
    const first = createEngine()
    await first.sync()
    await first.open(ROOM)
    server.state.offline = true
    const second = createEngine()
    await second.hydrate()
    await second.open(ROOM)
    expect(texts(second)).toEqual(['cũ'])
  })

  it('thiếu quá nhiều thì lấy trang cuối, cuộn lên tải tiếp phần trước', async () => {
    const engine = createEngine()
    await engine.sync()
    server.post('đầu tiên')
    await engine.open(ROOM)
    for (let i = 2; i <= 600; i++) server.post(String(i))
    await engine.sync()
    const seqs = () => (engine.store.getState().messages[ROOM] ?? []).map((m) => m.seq)
    expect(seqs()).toEqual(Array.from({ length: 50 }, (_, i) => 551 + i))
    await engine.history.older(PLACE)
    expect(seqs()).toEqual(Array.from({ length: 100 }, (_, i) => 501 + i))
  })

  it('máy chủ từ chối thì báo lỗi, tin sau vẫn đi', async () => {
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    server.state.refuse = true
    engine.outbox.send(PLACE, 'bị từ chối')
    await settle()
    server.state.refuse = false
    engine.outbox.send(PLACE, 'tin tốt')
    await settle()
    expect(texts(engine)).toEqual(['tin tốt'])
    expect(engine.store.getState().pending).toMatchObject([{ state: 'failed' }])
  })
})

describe('chữ bot đang viết', () => {
  it('nối tiếp, bỏ phần gửi lại, và không ghép hai đoạn bị hở', () => {
    const one = appendLive(undefined, { offset: 0, delta: 'Xin ' })
    const two = appendLive(one, { offset: 4, delta: 'chào' })
    expect(two.text).toBe('Xin chào')
    expect(appendLive(two, { offset: 4, delta: 'chào anh' }).text).toBe('Xin chào anh')
    expect(appendLive(two, { offset: 20, delta: 'sau' })).toEqual({ start: 20, text: 'sau' })
    expect(appendLive(two, { offset: 0, delta: 'Lại' })).toEqual({ start: 0, text: 'Lại' })
  })
})
