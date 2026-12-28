import { type Conversation, MessageTtl, type Person } from '@simple/contracts'
import { agents, conversations, members, messages, type Tx, topics, users } from '@simple/db'
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { addAgents, addMembers, agentsHere, agentsOfChannels, countMembers } from './channel.repo'
import { toMessages } from './chat.repo'
import { topicsOf } from './topics.repo'

/** Tin cuối cho Nhắn tin: bỏ qua tin nằm trong các thread của chế độ Làm việc. */
const lastChatSeq = sql`case when ${conversations.topicsEnabled} then (
  select m.seq from ${messages} m where m.conversation_id = ${conversations.id}
    and (m.topic_id is null or m.topic_id not in (
      select t.id from ${topics} t where t.conversation_id = ${conversations.id} and t.task))
  order by m.seq desc limit 1
) else ${conversations.lastSeq} end`

const newestFirst = sql`coalesce(${messages.createdAt}, ${conversations.createdAt}) desc`

/** Người bên kia của từng cuộc nhắn riêng giữa hai người. */
async function peersOf(tx: Tx, userId: string, ids: string[]) {
  const found = new Map<string, Person>()
  if (ids.length === 0) return found
  const rows = await tx
    .select({ conversationId: members.conversationId, id: users.id, name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(inArray(members.conversationId, ids), ne(members.userId, userId)))
  for (const { conversationId, ...person } of rows) found.set(conversationId, person)
  return found
}

/** Danh sách cho màn hình chính: kèm tin cuối, bot và vị trí đã đọc. */
export async function findConversations(
  tx: Tx,
  userId: string,
  conversationId?: string,
): Promise<Conversation[]> {
  const rows = await tx
    .select({
      conversation: conversations,
      lastReadSeq: members.lastReadSeq,
      muted: members.muted,
      pinned: members.pinned,
      wallpaper: members.wallpaper,
      agent: agents,
      message: messages,
    })
    .from(members)
    .innerJoin(conversations, eq(conversations.id, members.conversationId))
    .leftJoin(agents, eq(agents.id, conversations.agentId))
    .leftJoin(
      messages,
      and(eq(messages.conversationId, conversations.id), eq(messages.seq, lastChatSeq)),
    )
    .where(
      and(
        eq(members.userId, userId),
        conversationId ? eq(conversations.id, conversationId) : eq(members.hidden, false),
      ),
    )
    .orderBy(newestFirst, desc(conversations.id))
  const lastMessages = await toMessages(
    tx,
    rows.flatMap((row) => row.message ?? []),
  )
  const last = new Map(lastMessages.map((message) => [message.id, message]))
  const channels = rows.flatMap(({ conversation }) =>
    conversation.kind === 'channel' ? conversation.id : [],
  )
  const bots = await agentsOfChannels(tx, channels)
  for (const { conversation } of rows) {
    if (conversation.recordId) bots.set(conversation.id, await agentsHere(tx, conversation.id))
  }
  const counts = await countMembers(tx, channels)
  const topicLists = await topicsOf(
    tx,
    userId,
    rows.flatMap(({ conversation }) => (conversation.topicsEnabled ? conversation.id : [])),
  )
  const peers = await peersOf(
    tx,
    userId,
    rows.flatMap(({ conversation }) => (conversation.pairKey ? conversation.id : [])),
  )
  return rows.map(({ conversation, lastReadSeq, muted, pinned, wallpaper, agent, message }) => ({
    id: conversation.id,
    kind: conversation.kind,
    title: agent?.name ?? peers.get(conversation.id)?.name ?? conversation.title,
    agent,
    peer: peers.get(conversation.id) ?? null,
    agents: agent ? [agent] : (bots.get(conversation.id) ?? []),
    memberCount: counts.get(conversation.id) ?? 1,
    createdBy: conversation.createdBy,
    lastSeq: conversation.lastSeq,
    lastReadSeq,
    lastMessage: last.get(message?.id ?? '') ?? null,
    muted,
    pinned,
    wallpaper,
    ttlHours: MessageTtl.nullable().parse(conversation.ttlHours),
    look: conversation.look,
    avatar: conversation.avatar,
    topicsEnabled: conversation.topicsEnabled,
    topics: topicLists.get(conversation.id) ?? [],
    record:
      conversation.tableId && conversation.recordId
        ? { tableId: conversation.tableId, id: conversation.recordId }
        : null,
    createdAt: conversation.createdAt.toISOString(),
  }))
}

export async function getConversation(tx: Tx, userId: string, id: string): Promise<Conversation> {
  const [conversation] = await findConversations(tx, userId, id)
  if (!conversation) throw notFound('cuộc trò chuyện')
  return conversation
}

export async function insertChannel(
  tx: Tx,
  input: { title: string; userId: string; memberIds: string[]; agentIds: string[] },
) {
  const [row] = await tx
    .insert(conversations)
    .values({ kind: 'channel', title: input.title, createdBy: input.userId })
    .returning({ id: conversations.id })
  if (!row) throw new Error('Không tạo được kênh')
  await addMembers(tx, row.id, [input.userId, ...input.memberIds])
  await addAgents(tx, { ...input, conversationId: row.id })
  return getConversation(tx, input.userId, row.id)
}

/** Phần bình luận của một dòng, tạo khi có người mở lần đầu. Người mở được theo dõi từ lúc đó. */
export async function openRecordRoom(
  tx: Tx,
  input: { tableId: string; recordId: string; title: string; userId: string | null },
) {
  const { tableId, recordId, title, userId } = input
  await tx
    .insert(conversations)
    .values({ kind: 'channel', title, tableId, recordId, createdBy: userId })
    .onConflictDoNothing()
  const [row] = await tx
    .update(conversations)
    .set({ title })
    .where(and(eq(conversations.tableId, tableId), eq(conversations.recordId, recordId)))
    .returning({ id: conversations.id })
  if (!row) throw new Error('Không mở được phần bình luận')
  if (userId) await addMembers(tx, row.id, [userId], { hidden: true })
  return row.id
}

/** Mỗi người có đúng một cuộc nhắn riêng với mỗi bot, mở lại vẫn là cuộc cũ. */
export async function openAgentConversation(
  tx: Tx,
  input: { agentId: string; title: string; userId: string },
) {
  await tx
    .insert(conversations)
    .values({
      kind: 'direct',
      title: input.title,
      agentId: input.agentId,
      createdBy: input.userId,
    })
    .onConflictDoNothing()
  const [row] = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.kind, 'direct'),
        eq(conversations.agentId, input.agentId),
        eq(conversations.createdBy, input.userId),
      ),
    )
  if (!row) throw new Error('Không mở được cuộc trò chuyện')
  await tx
    .insert(members)
    .values({ conversationId: row.id, userId: input.userId })
    .onConflictDoNothing()
  return getConversation(tx, input.userId, row.id)
}

/** Hai người có đúng một cuộc nhắn riêng, ai mở trước cũng vậy. */
export async function openPersonConversation(
  tx: Tx,
  { userId, person }: { userId: string; person: Person },
) {
  const pairKey = [userId, person.id].sort().join(':')
  await tx
    .insert(conversations)
    .values({ kind: 'direct', title: '', pairKey, createdBy: userId })
    .onConflictDoNothing()
  const [row] = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.pairKey, pairKey))
  if (!row) throw new Error('Không mở được cuộc trò chuyện')
  await tx
    .insert(members)
    .values([userId, person.id].map((id) => ({ conversationId: row.id, userId: id })))
    .onConflictDoNothing()
  return getConversation(tx, userId, row.id)
}

export async function markRead(
  tx: Tx,
  input: { conversationId: string; userId: string; seq: number },
) {
  await tx
    .update(members)
    .set({ lastReadSeq: sql`greatest(${members.lastReadSeq}, ${input.seq})` })
    .where(and(eq(members.conversationId, input.conversationId), eq(members.userId, input.userId)))
}
