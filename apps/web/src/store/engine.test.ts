import 'fake-indexeddb/auto'
import type { Conversation, Message } from '@simple/contracts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Api, ApiError, NetworkError } from '../lib/api'
import { type LocalDb, openLocalDb } from '../lib/local-db'
import { createChatStore } from './chat-store'
import { ChatEngine } from './engine'
import { appendLive } from './merge'

const ME = '00000000-0000-7000-8000-000000000001'
const ROOM = '00000000-0000-7000-8000-000000000002'
const PLACE = { conversationId: ROOM, threadId: null, topicId: null }

/** Máy chủ giả giữ đúng hai lời hứa của máy chủ thật: số thứ tự liền nhau và chống trùng clientId. */
function createServer() {
  const messages: Message[] = []
  const uploads: Message['files'] = []
  const state = {
    offline: false,
    loseReply: false,
    refuse: false,
    calls: 0,
    history: null as string | null,
  }
  const post = (
    text: string,
    clientId: string | null = null,
    files: Message['files'] = [],
  ): Message => {
    const existing = clientId && messages.find((m) => m.clientId === clientId)
    if (existing) return existing
    const message: Message = {
      id: crypto.randomUUID(),
      conversationId: ROOM,
      seq: messages.length + 1,
      sender: { kind: 'user', id: ME, name: 'Tôi' },
      text,
      files,
      threadId: null,
      topicId: null,
      replyTo: null,
      mentions: [],
      reactions: [],
      clientId,
      runId: null,
      review: null,
      expiresAt: null,
      erased: false,
      createdAt: new Date().toISOString(),
    }
    messages.push(message)
    return message
  }
  const room = (): Conversation => ({
    id: ROOM,
    kind: 'direct',
    title: 'Bot',
    agent: null,
    peer: null,
    agents: [],
    memberCount: 1,
    createdBy: ME,
    lastSeq: messages.length,
    lastReadSeq: 0,
    lastMessage: messages.at(-1) ?? null,
    muted: false,
    pinned: false,
    wallpaper: null,
    ttlHours: null,
    topicsEnabled: false,
    topics: [],
    createdAt: new Date(0).toISOString(),
  })
  const reach = () => {
    state.calls += 1
    if (state.offline) throw new NetworkError('network')
  }
  const api = {
    conversations: async () => {
      reach()
      return { items: [room()], history: state.history }
    },
    messages: async (
      _id: string,
      range: { afterSeq?: number; beforeSeq?: number; limit: number },
    ) => {
      reach()
      const { afterSeq, beforeSeq = Number.POSITIVE_INFINITY, limit } = range
      if (afterSeq !== undefined) {
        return { items: messages.filter((m) => m.seq > afterSeq).slice(0, limit) }
      }
      return { items: messages.filter((m) => m.seq < beforeSeq).slice(-limit) }
    },
    agents: async () => ({ items: [] }),
    people: async () => ({ items: [] }),
    approvals: async () => ({ items: [] }),
    reviews: async () => ({ items: [] }),
    reactions: async () => ({ items: [] }),
    activeRuns: async () => ({ items: [] }),
    runs: async () => ({ items: [] }),
    board: async () => ({ items: [] }),
    sendMessage: async (
      _id: string,
      body: { text: string; clientId: string; fileIds: string[] },
    ) => {
      reach()
      if (state.refuse) throw new ApiError(400, 'bad_request', 'không hợp lệ')
      const message = post(
        body.text,
        body.clientId,
        body.fileIds.flatMap((id) => uploads.find((file) => file.id === id) ?? []),
      )
      if (state.loseReply) throw new NetworkError('network')
      return message
    },
    uploadFile: async (_id: string, file: { name: string; mime: string }, body: Blob) => {
      reach()
      const { name, mime } = file
      const id = crypto.randomUUID()
      uploads.push({
        id,
        name,
        mime,
        size: body.size,
        width: null,
        height: null,
        duration: null,
        hasPreview: false,
      })
      return uploads.at(-1)
    },
    markRead: async () => ({ ok: true }),
  }
  return { state, messages, uploads, post, api: api as unknown as Api }
}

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

  it('tải lùi tới đúng tin tìm thấy', async () => {
    for (let i = 1; i <= 600; i++) server.post(`tin ${i}`)
    const engine = createEngine()
    await engine.sync()
    await engine.open(ROOM)
    expect(texts(engine)).not.toContain('tin 30')
    await engine.loadUntil(ROOM, 30)
    expect(texts(engine)).toContain('tin 30')
    expect(new Set(texts(engine)).size).toBe(texts(engine).length)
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
    await engine.loadOlder(ROOM)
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
