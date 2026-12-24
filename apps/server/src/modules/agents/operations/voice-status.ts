import { Id, VoiceStatus } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain } from '../adapters'
import { voiceOf } from '../voice-access'

export const voiceStatus = defineOperation({
  name: 'voice.status',
  summary: 'Bot trong cuộc nhắn riêng này gọi thoại được không, và gọi theo cách nào',
  kind: 'query',
  input: z.object({ conversationId: Id }),
  output: VoiceStatus,
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/voice' },
  handler: async (ctx, { conversationId }) => {
    const { voice, endpoint } = await voiceOf(ctx, conversationId)
    if (!voice) return { mode: 'none' as const, voice: null, missing: 'dashboard' as const }
    const { live, turns, voice: name } = await explain(() => voice.status(endpoint))
    if (!live && !turns) return { mode: 'none' as const, voice: name, missing: 'setup' as const }
    return { mode: live ? ('live' as const) : ('turns' as const), voice: name, missing: null }
  },
})
