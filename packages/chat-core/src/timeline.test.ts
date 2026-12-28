import type { Message, Run } from '@simple/contracts'
import { expect, it } from 'vitest'
import { buildChannelTimeline, buildTimeline } from './timeline'

const message = (seq: number, createdAt: string, extra: Partial<Message> = {}): Message => ({
  id: `m${seq}`,
  conversationId: 'c',
  seq,
  sender: { kind: 'user', id: 'u', name: 'Anh' },
  text: String(seq),
  files: [],
  threadId: null,
  topicId: null,
  replyTo: null,
  mentions: [],
  reactions: [],
  clientId: null,
  runId: null,
  spoken: false,
  forwardedFrom: null,
  review: null,
  expiresAt: null,
  erased: false,
  createdAt,
  ...extra,
})
const run = (id: string, triggerMessageId: string, status: Run['status']): Run => ({
  id,
  conversationId: 'c',
  agentId: 'a',
  triggerMessageId,
  threadId: null,
  topicId: null,
  requestedBy: null,
  mergedInto: null,
  machineOff: false,
  title: '',
  status,
  error: null,
  steps: [],
  approval: null,
  createdAt: '2026-12-24T08:00:00Z',
})

it('việc lỗi nằm dưới tin đã giao, việc đang chạy nằm cuối, tin chờ gửi sau cùng', () => {
  const items = buildTimeline(
    [message(1, '2026-12-24T08:00:00Z'), message(2, '2026-12-24T08:01:00Z')],
    [run('r1', 'm1', 'failed'), run('r2', 'm1', 'running')],
    [
      {
        clientId: 'p',
        conversationId: 'c',
        threadId: null,
        text: '',
        files: [],
        createdAt: '2026-12-24T08:02:00Z',
        state: 'waiting',
        reason: null,
      },
    ],
  )
  expect(items.map((item) => item.key)).toEqual(['day-m1', 'm1', 'r1', 'm2', 'r2', 'p'])
})

it('tin chờ gửi xếp y như lúc đã gửi xong, kể cả khi mở đầu ngày mới', () => {
  const wait = (clientId: string, createdAt: string) => ({
    ...{ clientId, createdAt, conversationId: 'c', threadId: null, text: '', files: [] },
    ...{ state: 'waiting' as const, reason: null },
  })
  const old = [message(1, '2026-12-24T08:00:00Z')]
  const times = ['2026-12-24T08:01:00Z', '2026-12-26T08:00:00Z'] as const
  const before = buildTimeline(old, [], [wait('p', times[0]), wait('q', times[1])], new Set(), 'u')
  const sent = [message(2, times[0], { clientId: 'p' }), message(3, times[1], { clientId: 'q' })]
  const after = buildTimeline([...old, ...sent], [], [], new Set(), 'u')
  const shape = (items: typeof before) =>
    items.map((item) => [item.key, 'first' in item && item.first])
  expect(shape(before)).toEqual(shape(after))
})

it('gom tin liền nhau của cùng một người, sang ngày mới thì có mốc ngày', () => {
  const items = buildTimeline(
    [
      message(1, '2026-12-23T08:00:00Z'),
      message(2, '2026-12-23T08:01:00Z'),
      message(3, '2026-12-23T09:00:00Z'),
      message(4, '2026-12-24T09:00:30Z'),
    ],
    [],
    [],
  )
  expect(items.map((i) => (i.type === 'message' ? i.first : i.type))).toEqual([
    'day',
    true,
    false,
    true,
    'day',
    true,
  ])
})

it('kênh nhóm: trả lời gom vào tin mở đầu, chủ đề đã trôi lên thì có dòng báo', () => {
  const at = (minute: number) => `2026-12-24T08:0${minute}:00Z`
  const list = [
    message(1, at(0)),
    message(2, at(1), { threadId: 'm1' }),
    message(3, at(2)),
    message(4, at(3), { threadId: 'm1' }),
    message(5, at(4), { threadId: 'm3' }),
    message(6, at(5), { threadId: 'cu' }),
  ]
  const items = buildChannelTimeline(list, [{ ...run('r', 'm4', 'running'), threadId: 'm1' }], [])
  expect(items.map((item) => item.key)).toEqual([
    'day-m1',
    'm1',
    'm3',
    'activity-m4',
    'activity-m6',
  ])
  expect(items[1]).toMatchObject({ thread: { count: 2, last: { id: 'm4' }, run: { id: 'r' } } })
  expect(items[2]).toMatchObject({ thread: { count: 1, last: { id: 'm5' } } })
})

it('tin đã tự xóa thì biến mất, trừ khi nó mở đầu một chủ đề còn trả lời', () => {
  const at = '2026-01-01T00:00:00.000Z'
  const items = buildChannelTimeline(
    [
      message(1, at, { erased: true, text: '' }),
      message(2, at, { erased: true, text: '' }),
      message(3, at, { threadId: 'm2' }),
      message(4, at),
    ],
    [],
    [],
  )
  expect(items.flatMap((item) => (item.type === 'message' ? [item.message.seq] : []))).toEqual([
    2, 4,
  ])
})

it('bot trả lời xong mà còn xin đọc thêm dữ liệu thì thẻ duyệt vẫn hiện', () => {
  const asking: Run = {
    ...run('r1', 'm1', 'completed'),
    approval: { id: 'x', kind: 'rows', title: '', detail: null, choices: ['once'], decision: null },
  }
  const list = [message(1, '2026-12-24T08:00:00Z')]
  expect(buildTimeline(list, [asking], []).at(-1)).toMatchObject({ type: 'run', key: 'r1' })
  const done = { ...asking, approval: null }
  expect(buildTimeline(list, [done], []).at(-1)?.type).toBe('message')
})
