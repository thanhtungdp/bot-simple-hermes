import { randomInt } from 'node:crypto'
import type { BotChat, BotToken } from '@simple/contracts'
import {
  agents,
  botTokens,
  conversationAgents,
  conversations,
  type Db,
  members,
  messages,
  type Tx,
  topics,
  users,
} from '@simple/db'
import { type AnyColumn, and, asc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { usableAgents } from '../../platform/agent-access'
import { hashToken, randomToken, type SecretBox, safeEqual } from '../../platform/crypto'
import { assertQuotable, openAgentConversation } from '../chat'

const TOKEN = /^(\d{10}):([\w-]{43})$/
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i
const TEN_DIGITS = 1_000_000_000

type TokenRow = typeof botTokens.$inferSelect
type Agent = typeof agents.$inferSelect

const toToken = (row: TokenRow, secrets: SecretBox): BotToken => ({
  token: secrets.open(row.sealed),
  createdAt: row.createdAt.toISOString(),
  lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
})

export async function findToken(tx: Tx, agentId: string, secrets: SecretBox) {
  const [row] = await tx.select().from(botTokens).where(eq(botTokens.agentId, agentId))
  return row ? toToken(row, secrets) : null
}

/** Cùng dạng `số:chữ` với Telegram, để công cụ viết cho Telegram nhận ra. */
export async function issueToken(
  tx: Tx,
  { agentId, userId }: { agentId: string; userId: string },
  secrets: SecretBox,
) {
  const number = String(randomInt(TEN_DIGITS, TEN_DIGITS * 10))
  const secret = randomToken()
  const values = {
    number,
    secretHash: hashToken(secret),
    sealed: secrets.seal(`${number}:${secret}`),
    createdBy: userId,
    createdAt: new Date(),
    lastUsedAt: null,
  }
  const [row] = await tx
    .insert(botTokens)
    .values({ agentId, ...values })
    .onConflictDoUpdate({ target: botTokens.agentId, set: values })
    .returning()
  if (!row) throw new Error('Không tạo được mã')
  return toToken(row, secrets)
}

export const removeToken = (tx: Tx, agentId: string) =>
  tx.delete(botTokens).where(eq(botTokens.agentId, agentId))

/** Bot đang tắt thì mã cũng không dùng được. */
export async function authenticateBot(db: Db, token: string) {
  const [, number, secret] = TOKEN.exec(token) ?? []
  if (!number || !secret) return undefined
  const [row] = await db
    .select({ agent: agents, token: botTokens })
    .from(botTokens)
    .innerJoin(agents, eq(agents.id, botTokens.agentId))
    .where(and(eq(botTokens.number, number), eq(agents.enabled, true)))
  if (!row || !safeEqual(row.token.secretHash, hashToken(secret))) return undefined
  await db
    .update(botTokens)
    .set({ lastUsedAt: new Date() })
    .where(
      and(
        eq(botTokens.agentId, row.agent.id),
        or(
          isNull(botTokens.lastUsedAt),
          lt(botTokens.lastUsedAt, sql`now() - interval '1 minute'`),
        ),
      ),
    )
  return { ...row.agent, number }
}

export async function getEnabledAgent(tx: Tx, id: string): Promise<Agent> {
  const [row] = await tx
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.enabled, true)))
  if (!row) throw notFound('bot')
  return row
}

export interface Chat extends BotChat {
  /** Cuộc trò chuyện thật sự nhận tin. */
  conversationId: string
}

/**
 * `chat_id` là mã một kênh có bot, mã một người, email của người đó, hoặc mã cuộc nhắn riêng giữa
 * người đó và bot.
 */
export async function resolveChat(tx: Tx, agent: Agent, chatId: string): Promise<Chat> {
  const isId = UUID.test(chatId)
  if (isId) {
    const [room] = await tx
      .select({ conversation: conversations, present: conversationAgents.agentId })
      .from(conversations)
      .leftJoin(
        conversationAgents,
        and(
          eq(conversationAgents.conversationId, conversations.id),
          eq(conversationAgents.agentId, agent.id),
        ),
      )
      .where(eq(conversations.id, chatId))
    if (room?.present) {
      const { id, title } = room.conversation
      return { id, kind: 'channel', title, conversationId: id }
    }
    if (room?.conversation.kind === 'channel') {
      throw new AppError('forbidden', `${agent.name} chưa ở trong kênh này. Hãy thêm bot vào kênh`)
    }
    const { agentId, createdBy } = room?.conversation ?? {}
    if (agentId === agent.id && createdBy) return personChat(tx, agent, eq(users.id, createdBy))
    if (room) throw notFound('chat_id')
    return personChat(tx, agent, eq(users.id, chatId))
  }
  return personChat(tx, agent, eq(sql`lower(${users.email})`, chatId.toLowerCase()))
}

async function personChat(tx: Tx, agent: Agent, match: ReturnType<typeof eq>): Promise<Chat> {
  const [person] = await tx
    .select({ id: users.id, title: users.name })
    .from(users)
    .where(and(match, isNull(users.disabledAt)))
  if (!person) throw notFound('chat_id')
  if (!(await usableAgents(tx, person.id)).some(({ id }) => id === agent.id)) {
    throw new AppError('forbidden', `${person.title} chưa được dùng ${agent.name}`)
  }
  const { id: conversationId } = await openAgentConversation(tx, {
    agentId: agent.id,
    title: agent.name,
    userId: person.id,
  })
  return { ...person, kind: 'person', conversationId }
}

const matches = (ref: string, id: AnyColumn, number: AnyColumn) =>
  UUID.test(ref) ? eq(id, ref) : eq(number, Number(ref))

async function findMessageRef(tx: Tx, conversationId: string, ref: string) {
  const [row] = await tx
    .select()
    .from(messages)
    .where(
      and(eq(messages.conversationId, conversationId), matches(ref, messages.id, messages.seq)),
    )
  if (!row) throw notFound('tin nhắn')
  return row
}

export interface Target {
  threadId: string | null
  topicId: string | null
  replyToId: string | null
  /** Trả lại cho phần mềm gọi, dưới tên `message_thread_id`. */
  number: number | null
}

/**
 * Chỗ tin sẽ nằm. `message_thread_id` là số của một topic, hoặc của tin mở đầu một chủ đề. Trả lời
 * một tin thì vào chủ đề của tin đó, còn trong topic và cuộc nhắn riêng thì trích dẫn nó.
 */
export async function resolveTarget(
  tx: Tx,
  { conversationId, kind }: Chat,
  { threadRef, replyRef }: { threadRef?: string | undefined; replyRef?: string | undefined },
): Promise<Target> {
  const inChannel = kind === 'channel'
  const topic =
    threadRef && inChannel ? await findOpenTopic(tx, conversationId, threadRef) : undefined
  // Bất kỳ tin nào trong chủ đề cũng dẫn về tin mở đầu của chủ đề đó.
  const inThread = async (message: typeof messages.$inferSelect): Promise<Target> => {
    const { threadId, topicId } = message
    const root = threadId ? await findMessageRef(tx, conversationId, threadId) : message
    return { threadId: root.id, topicId, replyToId: null, number: root.seq }
  }
  let target: Target = { threadId: null, topicId: null, replyToId: null, number: null }
  if (topic) target = { ...target, topicId: topic.placeId, number: topic.number }
  else if (threadRef && inChannel) {
    target = await inThread(await findMessageRef(tx, conversationId, threadRef))
  }
  if (!replyRef) return target
  const replied = await findMessageRef(tx, conversationId, replyRef)
  if (inChannel && !topic && !target.threadId) {
    if (!replied.topicId || replied.threadId) return inThread(replied)
    target.topicId = replied.topicId
  }
  await assertQuotable(tx, conversationId, replied.id)
  return { ...target, replyToId: replied.id }
}

async function findOpenTopic(tx: Tx, conversationId: string, ref: string) {
  const [row] = await tx
    .select({ topic: topics, on: conversations.topicsEnabled })
    .from(topics)
    .innerJoin(conversations, eq(conversations.id, topics.conversationId))
    .where(
      and(
        eq(topics.conversationId, conversationId),
        isNull(topics.deletedAt),
        matches(ref, topics.id, topics.number),
      ),
    )
  if (!row) return undefined
  const { id, number, general, closed } = row.topic
  if (closed) throw new AppError('forbidden', 'Topic này đã đóng')
  // Kênh đã tắt topic thì tin vào luồng chung, để phần mềm đang gọi không phải sửa.
  return { number, placeId: row.on && !general ? id : null }
}

/** Những nơi chọn được khi lấy lệnh mẫu. Chỉ gồm các kênh mà người xem cũng đang ở trong. */
export async function findChats(tx: Tx, agentId: string, userId: string): Promise<BotChat[]> {
  const channels = await tx
    .select({ id: conversations.id, title: conversations.title })
    .from(conversations)
    .innerJoin(conversationAgents, eq(conversationAgents.conversationId, conversations.id))
    .innerJoin(members, eq(members.conversationId, conversations.id))
    .where(and(eq(conversationAgents.agentId, agentId), eq(members.userId, userId)))
    .orderBy(asc(conversations.title))
  const people = await tx
    .select({ id: users.id, title: users.name })
    .from(users)
    .where(isNull(users.disabledAt))
    .orderBy(asc(users.name))
  return [
    ...channels.map((item) => ({ ...item, kind: 'channel' as const })),
    ...people.map((item) => ({ ...item, kind: 'person' as const })),
  ]
}
