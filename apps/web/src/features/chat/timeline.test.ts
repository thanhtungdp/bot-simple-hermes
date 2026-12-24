import type { Message, Run } from '@simple/contracts'
import { expect, it } from 'vitest'
import { buildTimeline } from './timeline'

const message = (seq: number, createdAt: string, extra: Partial<Message> = {}): Message => ({
  id: `m${seq}`,
  conversationId: 'c',
  seq,
  sender: { kind: 'user', id: 'u', name: 'Anh' },
  text: String(seq),
  files: [],
  clientId: null,
  runId: null,
  createdAt,
  ...extra,
})
const run = (id: string, triggerMessageId: string, status: Run['status']): Run => ({
  id,
  conversationId: 'c',
  agentId: 'a',
  triggerMessageId,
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
        text: '',
        files: [],
        createdAt: '',
        state: 'waiting',
        reason: null,
      },
    ],
  )
  expect(items.map((item) => item.key)).toEqual(['day-m1', 'm1', 'r1', 'm2', 'r2', 'p'])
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
