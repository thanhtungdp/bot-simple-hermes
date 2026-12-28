import type { Conversation, Run, Topic } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createChatStore } from './chat-store'
import type { ChatEngine } from './engine'
import { botThreads, groupByState, startThread, threadName, type WorkBot } from './work'
import { workRows } from './work-rows'

const topic = (id: string, change: Partial<Topic> = {}): Topic => ({
  id,
  number: 1,
  title: id,
  icon: '💬',
  general: id === 'chung',
  pinned: false,
  closed: false,
  createdBy: null,
  lastSeq: 1,
  unread: 0,
  muted: false,
  ...change,
})
const room = (topics: Topic[], change: Partial<Conversation> = {}) =>
  ({
    id: 'room',
    topicsEnabled: topics.length > 0,
    topics,
    lastSeq: 9,
    lastReadSeq: 9,
    ...change,
  }) as Conversation
const run = (topicId: string | null, status: Run['status'], change: Partial<Run> = {}) =>
  ({ topicId, status, approval: null, createdAt: '1', ...change }) as Run
const states = (conversation: Conversation, runs: Run[]) =>
  botThreads(conversation, runs).map(({ key, state }) => [key, state])

describe('thread của bot', () => {
  it('việc chờ người dùng đứng đầu, rồi tới đang chạy, chờ lượt, vừa xong, đã xem', () => {
    const topics = ['chung', 'cu', 'xong', 'cho', 'chay', 'doi'].map((id, i) =>
      topic(id, { lastSeq: i + 1, unread: id === 'xong' ? 2 : 0 }),
    )
    const runs = [run('doi', 'queued'), run('chay', 'running'), run('cho', 'waiting')]
    expect(states(room(topics), runs)).toEqual([
      ['cho', 'wait'],
      ['chay', 'run'],
      ['doi', 'queue'],
      ['xong', 'done'],
      ['cu', 'old'],
      ['room', 'old'],
    ])
    const groups = groupByState(botThreads(room(topics), runs))
    expect(Object.values(groups).map(({ length }) => length)).toEqual([1, 2, 1, 2])
  })

  it('bot đã trả lời mà còn xin đọc thêm dữ liệu vẫn là chờ người dùng', () => {
    const asking = run('a', 'completed', { approval: { id: 'x' } as Run['approval'] })
    expect(states(room([topic('a')]), [asking])).toEqual([['a', 'wait']])
  })

  it('chỉ báo lỗi khi lần chạy gần nhất bị lỗi', () => {
    const failed = run('a', 'failed', { createdAt: '1' })
    expect(states(room([topic('a')]), [failed])).toEqual([['a', 'failed']])
    const retried = run('a', 'completed', { createdAt: '2' })
    expect(states(room([topic('a')]), [failed, retried])).toEqual([['a', 'old']])
  })

  it('bot chưa chia topic là một thread, chưa nhắn gì thì không có thread nào', () => {
    expect(states(room([], { lastReadSeq: 5 }), [])).toEqual([['room', 'done']])
    expect(states(room([], { lastSeq: 0, lastReadSeq: 0 }), [])).toEqual([])
    // Topic chung chưa có tin thì khỏi hiện, topic đã tắt báo thì không tính là mới.
    const topics = [topic('chung', { lastSeq: 0 }), topic('a', { unread: 3, muted: true })]
    expect(states(room(topics), [])).toEqual([['a', 'old']])
  })
})

it('đặt tên thread từ câu đầu, bỏ phần xưng hô', () => {
  expect(threadName('Nhờ em so giá A50 của ba nhà cung cấp giúp anh nhé!')).toBe(
    'So giá A50 của ba nhà cung cấp',
  )
  expect(threadName('làm báo giá cho chị Hoa, gửi kèm file Excel và bản in')).toBe(
    'Làm báo giá cho chị Hoa, gửi kèm…',
  )
  expect(threadName('\n\n# Tổng kết tuần\nchi tiết bên dưới')).toBe('Tổng kết tuần')
  // Tên riêng bắt đầu giống lời nhờ thì giữ nguyên.
  expect(threadName('Hãylàm')).toBe('Hãylàm')
  expect(threadName('giúp anh')).toBe('Giúp anh')
  expect(threadName('  ')).toBe('')
  expect(threadName('a'.repeat(200)).length).toBeLessThanOrEqual(80)
})

it('mở thread mới: bật topic nếu chưa có, và tin đầu vào đúng topic ngay', async () => {
  const store = createChatStore()
  store.setState({ conversations: [room([])] })
  const send = vi.fn()
  const engine = {
    store,
    outbox: { send },
    drafts: { setText: vi.fn(), setFiles: vi.fn() },
    changeConversation: async (change: Promise<Conversation>) =>
      store.setState({ conversations: [await change] }),
  } as unknown as ChatEngine
  const api = {
    setTopics: vi.fn(async () => room([topic('chung')])),
    createTopic: vi.fn(async (_id: string, { title }: { title: string }) =>
      topic('moi', { title }),
    ),
  }
  const first = { text: 'Kiểm tồn kho', files: [], untitled: 'Thread mới' }
  expect(await startThread(engine, api, 'room', first)).toBe('moi')
  await startThread(engine, api, 'room', { ...first, text: '' })
  expect(api.setTopics).toHaveBeenCalledTimes(1)
  expect(api.createTopic.mock.calls.map(([, body]) => body.title)).toEqual([
    'Kiểm tồn kho',
    'Thread mới',
  ])
  expect(store.getState().conversations[0]?.topics.map(({ id }) => id)).toEqual(['chung', 'moi'])
  expect(send).toHaveBeenCalledWith(
    { conversationId: 'room', threadId: null, topicId: 'moi' },
    'Kiểm tồn kho',
    [],
  )
})

it('danh sách trên điện thoại: việc chờ mình ở trên cùng, mỗi bot ba thread, không giấu việc đang chạy', () => {
  const topics = ['a', 'b', 'c', 'd', 'e'].map((id) => topic(id))
  const bot = (runs: Run[]) =>
    ({
      agent: { id: 'kho' },
      conversation: undefined,
      threads: botThreads(room(topics), runs),
    }) as unknown as WorkBot
  const keys = (runs: Run[], opened: string[] = []) =>
    workRows([bot(runs)], opened).map(({ key }) => key)
  expect(keys([run('e', 'waiting')])).toEqual([
    'waiting',
    'e:wait',
    'bot:kho',
    'a',
    'b',
    'c',
    'more:kho',
  ])
  expect(keys([], ['kho'])).toHaveLength(7)
  expect(keys(['a', 'b', 'c', 'd'].map((id) => run(id, 'running')))).toHaveLength(6)
})
