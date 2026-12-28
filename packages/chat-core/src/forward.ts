import type { Agent, Colleague, Conversation, Message } from '@simple/contracts'
import { MAX_FORWARD_TARGETS } from '@simple/contracts/limits'
import { searchKey } from '@simple/i18n'
import type { Api } from './api'
import type { ChatState } from './chat-store'
import type { ChatEngine } from './engine'
import { unreadOf } from './topics'

/** Thứ đang được chuyển: cả một tin, hoặc chỉ một file. */
export type ForwardSource =
  | { kind: 'message'; id: string; conversationId: string }
  | { kind: 'file'; id: string; conversationId?: string | undefined }

/** Một nơi nhận. Người và bot chưa từng nhắn thì chưa có cuộc trò chuyện. */
export type ForwardTarget = { id: string; name: string; key: string } & (
  | { kind: 'room'; who: Conversation }
  | { kind: 'agent'; who: Agent }
  | { kind: 'person'; who: Colleague }
)

/** Tin nào chuyển tiếp được. File bot làm ra mà chưa được duyệt thì chưa. */
export const canForward = ({ erased, review }: Message) =>
  !erased && (!review || review.status === 'approved')

/** Nơi vừa nhắn đứng trước, rồi tới bot và người chưa từng nhắn. Bỏ chính nơi đang có tin đó. */
export function forwardTargets(
  { conversations, agents, people }: Pick<ChatState, 'conversations' | 'agents' | 'people'>,
  meId: string,
  except: string | undefined,
): ForwardTarget[] {
  const target = <T>(id: string, name: string, who: T) => ({ id, name, key: searchKey(name), who })
  const usable = new Set(agents.flatMap(({ id, enabled }) => (enabled ? id : [])))
  const opened = new Set(conversations.map(({ agent, peer }) => agent?.id ?? peer?.id))
  const rooms = conversations
    .filter(({ id, agent }) => id !== except && (!agent || usable.has(agent.id)))
    .map((room): ForwardTarget => ({ kind: 'room', ...target(room.id, room.title, room) }))
  const byKey = (a: ForwardTarget, b: ForwardTarget) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  const bots = agents
    .filter(({ id }) => usable.has(id) && !opened.has(id))
    .map((agent): ForwardTarget => ({ kind: 'agent', ...target(agent.id, agent.name, agent) }))
  const persons = Object.values(people)
    .filter(({ id }) => id !== meId && !opened.has(id))
    .map((who): ForwardTarget => ({ kind: 'person', ...target(who.id, who.name, who) }))
  return [...rooms, ...bots.sort(byKey), ...persons.sort(byKey)]
}

/** Bấm lần đầu là chọn, bấm lần nữa là bỏ. Đã đủ số nơi nhận thì trả về `undefined`. */
export function toggledTarget(picked: readonly ForwardTarget[], item: ForwardTarget) {
  if (picked.some(({ id }) => id === item.id)) return picked.filter(({ id }) => id !== item.id)
  return picked.length < MAX_FORWARD_TARGETS ? [...picked, item] : undefined
}

/** Mở cuộc nhắn riêng cho ai chưa có rồi gửi một lượt tới mọi nơi. */
export async function sendForward(
  { engine, api }: { engine: ChatEngine; api: Pick<Api, 'forward'> },
  input: {
    source: ForwardSource
    targets: readonly ForwardTarget[]
    note: string
    /** Giữ nguyên khi thử lại, để không nơi nào nhận hai lần. */
    clientId: string
  },
) {
  const { source, targets, note, clientId } = input
  const conversationIds: string[] = []
  for (const { kind, id } of targets) {
    if (kind === 'room') conversationIds.push(id)
    else
      conversationIds.push(await (kind === 'agent' ? engine.openAgent(id) : engine.openPerson(id)))
  }
  const roomOf = (id: string) =>
    engine.store.getState().conversations.find((room) => room.id === id)
  const isRead = (id: string) => {
    const room = roomOf(id)
    return room !== undefined && unreadOf(room) === 0
  }
  const read = conversationIds.filter(isRead)
  const { messages } = await api.forward({
    ...(source.kind === 'file' ? { fileId: source.id } : { messageId: source.id }),
    conversationIds,
    note: note.trim(),
    clientId,
  })
  for (const message of messages) engine.receiveMessage(message)
  // Tin mình vừa gửi không làm nơi đó thành chưa đọc. Có ai nhắn chen vào thì để nguyên.
  for (const { conversationId: id, seq } of messages) {
    if (read.includes(id) && roomOf(id)?.lastSeq === seq) engine.markRead(id)
  }
}
