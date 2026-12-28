import type { Agent, Colleague, Conversation, Message } from '@simple/contracts'
import { MAX_FORWARD_TARGETS } from '@simple/contracts/limits'
import { expect, it, vi } from 'vitest'
import type { ChatEngine } from './engine'
import { type ForwardTarget, forwardTargets, sendForward, toggledTarget } from './forward'

const room = (id: string, more: object = {}) =>
  ({ id, title: id, agent: null, peer: null, ...more }) as unknown as Conversation
const bot = (id: string, enabled = true) => ({ id, name: id, enabled }) as Agent
const person = (id: string) => ({ id, name: id }) as Colleague

it('nơi vừa nhắn đứng trước, rồi tới bot và người chưa nhắn, mỗi nơi chỉ một dòng', () => {
  const found = forwardTargets(
    {
      conversations: [
        room('Kho'),
        room('Đang xem'),
        room('Riêng', { peer: { id: 'Lan' } }),
        room('Bot cũ', { agent: { id: 'tắt' } }),
      ],
      agents: [bot('tắt', false), bot('Bot Mới')],
      people: { Tôi: person('Tôi'), Lan: person('Lan'), Mai: person('Mai'), An: person('An') },
    },
    'Tôi',
    'Đang xem',
  )
  expect(found.map(({ id }) => id)).toEqual(['Kho', 'Riêng', 'Bot Mới', 'An', 'Mai'])
})

it('bấm lần nữa là bỏ, đủ số nơi nhận thì không thêm được', () => {
  const target = (id: number) => ({ id: `${id}` }) as ForwardTarget
  const full = Array.from({ length: MAX_FORWARD_TARGETS }, (_, id) => target(id))
  expect(toggledTarget(full, target(0))).toHaveLength(MAX_FORWARD_TARGETS - 1)
  expect(toggledTarget(full, target(99))).toBeUndefined()
})

it('mở cuộc nhắn riêng cho ai chưa có rồi mới gửi, chỗ đã đọc hết thì vẫn là đã đọc', async () => {
  const seen = (id: string, lastReadSeq: number) => room(id, { lastSeq: 4, lastReadSeq })
  const store = {
    conversations: [seen('kho', 4), seen('nhóm', 1), seen('phòng mai', 4), seen('phòng bot', 4)],
  }
  const sent = (conversationId: string) => ({ conversationId, seq: 5 }) as Message
  const forward = vi.fn(async ({ conversationIds }: { conversationIds: string[] }) => ({
    messages: conversationIds.map(sent),
  }))
  const markRead = vi.fn()
  const engine = {
    store: { getState: () => store },
    openAgent: async (id: string) => `phòng ${id}`,
    openPerson: async (id: string) => `phòng ${id}`,
    // Ở phòng của bot, bot trả lời chen vào ngay.
    receiveMessage: ({ conversationId, seq }: Message) => {
      store.conversations = store.conversations.map((item) =>
        item.id === conversationId
          ? { ...item, lastSeq: item.id === 'phòng bot' ? seq + 1 : seq }
          : item,
      )
    },
    markRead,
  } as unknown as ChatEngine
  const targets = [
    { kind: 'room', id: 'kho' },
    { kind: 'room', id: 'nhóm' },
    { kind: 'person', id: 'mai' },
    { kind: 'agent', id: 'bot' },
  ] as ForwardTarget[]
  const source = { kind: 'file', id: 'f1' } as const
  await sendForward({ engine, api: { forward } }, { source, targets, note: ' xem ', clientId: 'c' })
  expect(forward).toHaveBeenCalledWith({
    fileId: 'f1',
    conversationIds: ['kho', 'nhóm', 'phòng mai', 'phòng bot'],
    note: 'xem',
    clientId: 'c',
  })
  expect(markRead.mock.calls).toEqual([['kho'], ['phòng mai']])
})
