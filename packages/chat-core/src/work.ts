import type { Agent, Conversation, Run, Topic } from '@simple/contracts'
import type { Api } from './api'
import { type LocalFile, placeKey } from './chat-store'
import type { ChatEngine } from './engine'
import { isAsking } from './timeline'
import { topicKey, unreadOf } from './topics'

/** Xếp theo việc cần người dùng để mắt tới trước. */
export const THREAD_STATES = ['wait', 'run', 'queue', 'failed', 'done', 'old'] as const
/** `done` là có kết quả mà chưa xem, `old` là đã xem. */
export type ThreadState = (typeof THREAD_STATES)[number]

/** Một việc giao cho bot: một topic trong cuộc nhắn riêng, hoặc cả cuộc nếu chưa chia topic. */
export interface BotThread {
  key: string
  conversation: Conversation
  /** Trống khi cuộc trò chuyện chưa chia topic. */
  topic: Topic | undefined
  /** Mã mà tin trong thread này mang theo, rỗng là topic chung. */
  topicId: string | null
  /** Rỗng thì hiện chữ "Chung". */
  title: string | null
  state: ThreadState
  lastSeq: number
}

function stateOf(runs: Run[], unread: number): ThreadState {
  if (runs.some((run) => run.status === 'waiting' || isAsking(run))) return 'wait'
  if (runs.some(({ status }) => status === 'running')) return 'run'
  if (runs.some(({ status }) => status === 'queued')) return 'queue'
  const last = runs.reduce<Run | undefined>(
    (latest, run) => (latest && latest.createdAt > run.createdAt ? latest : run),
    undefined,
  )
  if (last?.status === 'failed') return 'failed'
  return unread > 0 ? 'done' : 'old'
}

const inOrder = (a: BotThread, b: BotThread) =>
  THREAD_STATES.indexOf(a.state) - THREAD_STATES.indexOf(b.state) ||
  Number(b.topic?.pinned ?? false) - Number(a.topic?.pinned ?? false) ||
  b.lastSeq - a.lastSeq

/** Các thread của một bot, việc đang chờ người dùng đứng đầu. Chưa nhắn gì thì không có thread nào. */
export function botThreads(conversation: Conversation, runs: Run[] = []): BotThread[] {
  const { id, topicsEnabled, topics, lastSeq } = conversation
  if (!topicsEnabled) {
    if (lastSeq === 0) return []
    const state = stateOf(runs, unreadOf(conversation))
    const whole = { conversation, topic: undefined, topicId: null, title: null }
    return [{ ...whole, key: id, state, lastSeq }]
  }
  return topics
    .filter((topic) => !topic.general || topic.lastSeq > 0)
    .map((topic) => {
      const topicId = topicKey(topic)
      const own = runs.filter((run) => (run.topicId ?? null) === topicId)
      return {
        key: topicId ?? id,
        conversation,
        topic,
        topicId,
        title: topic.title,
        state: stateOf(own, topic.muted ? 0 : topic.unread),
        lastSeq: topic.lastSeq,
      }
    })
    .sort(inOrder)
}

export interface WorkBot {
  agent: Pick<Agent, 'id' | 'name' | 'color' | 'shape' | 'avatar'>
  /** Trống khi chưa từng nhắn cho bot này. */
  conversation: Conversation | undefined
  threads: BotThread[]
}

/** Mọi bot người này dùng được cùng các thread của mình với nó. Bot đã ghim đứng trước. */
export function workBots(
  conversations: Conversation[],
  agents: Agent[],
  runs: Record<string, Run[]>,
): WorkBot[] {
  const opened = conversations
    .flatMap((conversation) => {
      const { agent, id, pinned } = conversation
      return agent
        ? [{ agent, pinned, conversation, threads: botThreads(conversation, runs[id]) }]
        : []
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
  const known = new Set(opened.map(({ agent }) => agent.id))
  const others = agents.filter(({ id, enabled }) => enabled && !known.has(id))
  return [...opened, ...others.map((agent) => ({ agent, conversation: undefined, threads: [] }))]
}

/** Gom thread của mọi bot theo trạng thái. Việc đang chạy và chờ lượt nằm chung một nhóm. */
export function groupByState(threads: BotThread[]) {
  const pick = (...states: ThreadState[]) => threads.filter(({ state }) => states.includes(state))
  return {
    wait: pick('wait'),
    run: pick('run', 'queue'),
    done: pick('done', 'failed'),
    old: pick('old'),
  }
}

const MAX_WORDS = 8
/** Ngắn hơn mức 80 của máy chủ, để tên không bị cắt giữa chừng trong danh sách. */
const MAX_NAME = 60
const LEAD =
  /^(?:(?:nhờ|giúp|làm giúp|làm ơn|hãy|please|can you|could you|help me|em ơi)(?:\s+(?:em|anh|chị|tôi|mình))?(?![\p{L}\p{N}])[\s,:]*)+/iu
const TAIL = /[\s,]+(?:giúp|cho|hộ)\s+(?:anh|chị|tôi|mình)(?:\s+(?:nhé|với|nha|đi))?$/iu

/** Đặt tên thread từ câu giao việc đầu tiên, bỏ phần xưng hô. Rỗng khi tin không có chữ. */
export function threadName(text: string): string {
  const line = text
    .split('\n')
    .map((part) => part.replace(/^[\s#>*-]+/, '').trim())
    .find(Boolean)
  if (!line) return ''
  const plain = line.replace(/[\s.!?…:,;]+$/u, '')
  const short = plain.replace(LEAD, '').replace(TAIL, '').trim() || plain
  const words = short.split(/\s+/)
  let name = words.slice(0, MAX_WORDS).join(' ')
  const cut = name.length > MAX_NAME
  if (cut)
    name = name.slice(
      0,
      name.lastIndexOf(' ', MAX_NAME) > 0 ? name.lastIndexOf(' ', MAX_NAME) : MAX_NAME,
    )
  if (cut || words.length > MAX_WORDS) name += '…'
  return name.charAt(0).toLocaleUpperCase() + name.slice(1)
}

/** Nơi soạn thread mới của một cuộc trò chuyện. Chỉ dùng để giữ bản nháp, không gửi lên máy chủ. */
export const newThreadPlace = (conversationId: string) => ({
  conversationId,
  threadId: null,
  topicId: `new:${conversationId}`,
})

/** Đổi sang bot khác khi đang soạn thread mới: chữ và file đi theo. */
export function carryDraft({ store, drafts }: ChatEngine, from: string, to: string) {
  const old = placeKey(newThreadPlace(from))
  const next = placeKey(newThreadPlace(to))
  const { drafts: texts, draftFiles } = store.getState()
  if (texts[old]?.trim()) drafts.setText(next, texts[old])
  if (draftFiles[old]?.length) drafts.setFiles(next, draftFiles[old])
  clearDraft({ drafts }, from)
}

function clearDraft({ drafts }: Pick<ChatEngine, 'drafts'>, conversationId: string) {
  const key = placeKey(newThreadPlace(conversationId))
  drafts.setText(key, '')
  drafts.setFiles(key, [])
}

/**
 * Mở thread mới với bot rồi giao việc đầu tiên. Bot chưa chia topic thì bật lên, tin cũ nằm ở topic
 * chung. Trả về mã topic vừa mở.
 */
export async function startThread(
  engine: ChatEngine,
  api: Pick<Api, 'setTopics' | 'createTopic'>,
  conversationId: string,
  first: { text: string; files: LocalFile[]; untitled: string },
): Promise<string> {
  const { store, outbox } = engine
  const find = () => store.getState().conversations.find(({ id }) => id === conversationId)
  if (!find()?.topicsEnabled) await engine.changeConversation(api.setTopics(conversationId, true))
  // Tin thoại nào cũng tên "voice.m4a", lấy làm tên thread thì không phân biệt được.
  const file = first.files.find(({ duration }) => duration === undefined)
  const title = threadName(first.text) || file?.name.slice(0, MAX_NAME) || first.untitled
  const topic = await api.createTopic(conversationId, { title, icon: '💬' })
  // Máy chủ cũng báo có topic mới, nhưng chờ báo thì tin đầu sẽ hiện nhầm ở topic chung.
  store.setState(({ conversations }) => ({
    conversations: conversations.map((item) =>
      item.id === conversationId && !item.topics.some(({ id }) => id === topic.id)
        ? { ...item, topics: [...item.topics, topic] }
        : item,
    ),
  }))
  outbox.send({ conversationId, threadId: null, topicId: topic.id }, first.text, first.files)
  clearDraft(engine, conversationId)
  return topic.id
}
