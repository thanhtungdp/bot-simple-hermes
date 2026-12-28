import 'fake-indexeddb/auto'
import type { Message, Reaction } from '@simple/contracts'
import { expect, it } from 'vitest'
import type { Api } from './api'
import { createChatStore } from './chat-store'
import { openLocalDb } from './idb'
import { MessageReactions } from './message-reactions'

const me = { id: 'me', name: 'Tôi' }
const lan = { id: 'lan', name: 'Lan' }

const message = (seq: number, reactions: Reaction[] = []): Message => ({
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
  reactions,
  clientId: null,
  runId: null,
  spoken: false,
  forwardedFrom: null,
  review: null,
  expiresAt: null,
  erased: false,
  createdAt: new Date(0).toISOString(),
})

async function setup(messages: Message[], api: Partial<Api>) {
  const store = createChatStore()
  store.setState({ messages: { c: messages }, tails: { c: { from: 0, to: null, start: true } } })
  const db = await openLocalDb(crypto.randomUUID())
  const reactions = new MessageReactions(api as Api, db, store)
  return { reactions, all: () => store.getState().messages.c ?? [] }
}

it('thả thì hiện ngay, bấm lại thì gỡ', async () => {
  const sent: boolean[] = []
  const { reactions, all } = await setup([message(1, [{ emoji: '👍', users: [lan] }])], {
    react: async (_id, emoji, on) => {
      sent.push(on)
      return { reactions: [{ emoji, users: on ? [lan, me] : [lan] }] }
    },
  })
  const [first] = all()
  if (!first) throw new Error('thiếu tin')
  const saving = reactions.toggle(first, '👍', me)
  expect(all()[0]?.reactions).toEqual([{ emoji: '👍', users: [lan, me] }])
  await saving
  await reactions.toggle(all()[0] ?? first, '👍', me)
  expect(all()[0]?.reactions).toEqual([{ emoji: '👍', users: [lan] }])
  expect(sent).toEqual([true, false])
})

it('lưu không được thì trả lại như cũ', async () => {
  const { reactions, all } = await setup([message(1)], {
    react: async () => {
      throw new Error('mất mạng')
    },
  })
  await expect(reactions.toggle(message(1), '🎉', me)).rejects.toThrow('mất mạng')
  expect(all()[0]?.reactions).toEqual([])
})

it('nối lại thì cập nhật cả tin cũ, tin không đổi giữ nguyên đối tượng', async () => {
  const before = [message(1, [{ emoji: '👀', users: [lan] }]), message(2), message(3)]
  const { reactions, all } = await setup(before, {
    reactions: async () => ({
      items: [{ messageId: 'm2', reactions: [{ emoji: '🎉', users: [lan] }] }],
    }),
  })
  await reactions.refresh('c')
  expect(all().map((item) => item.reactions.length)).toEqual([0, 1, 0])
  expect(all()[2]).toBe(before[2])
})
