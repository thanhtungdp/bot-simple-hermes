import { Id, LiveCall } from '@simple/contracts'
import { messages } from '@simple/db'
import { and, desc, eq, isNull, ne } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain } from '../adapters'
import { assertVoice } from '../voice-access'

const HISTORY = 12
const HISTORY_TEXT = 400

export const voiceOpen = defineOperation({
  name: 'voice.open',
  summary: 'Mở cuộc gọi liền mạch với bot. Âm thanh đi thẳng giữa trình duyệt và dịch vụ giọng nói',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    topicId: Id.nullable().default(null).describe('Topic đang mở lúc gọi.'),
    sdp: z.string().min(1).max(100_000).describe('Lời mời WebRTC, giữ nguyên từng ký tự.'),
  }),
  output: LiveCall,
  permission: 'chat.write',
  secretOutput: true,
  http: { method: 'POST', path: '/v1/conversations/:conversationId/voice/open' },
  handler: async (ctx, { conversationId, topicId, sdp }) => {
    const { voice, endpoint } = await assertVoice(ctx, conversationId)
    const recent = await ctx.tx
      .select({ kind: messages.senderKind, text: messages.text })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          isNull(messages.threadId),
          topicId ? eq(messages.topicId, topicId) : isNull(messages.topicId),
          isNull(messages.erasedAt),
          ne(messages.text, ''),
        ),
      )
      .orderBy(desc(messages.seq))
      .limit(HISTORY)
    const history = recent
      .reverse()
      .map(({ kind, text }) => ({ mine: kind === 'user', text: text.slice(0, HISTORY_TEXT) }))
    return explain(() => voice.open(endpoint, { sdp, history }))
  },
})
