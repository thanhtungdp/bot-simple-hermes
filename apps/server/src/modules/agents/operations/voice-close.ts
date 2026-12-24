import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain } from '../adapters'
import { assertVoice } from '../voice-access'

export const voiceClose = defineOperation({
  name: 'voice.close',
  summary: 'Báo đã gác máy, để dịch vụ giọng nói ngừng tính tiền',
  kind: 'mutation',
  input: z.object({ conversationId: Id, releaseId: z.string().min(1).max(500) }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/voice/close' },
  handler: async (ctx, { conversationId, releaseId }) => {
    const { voice, endpoint } = await assertVoice(ctx, conversationId)
    await explain(() => voice.release(endpoint, releaseId))
    return OK
  },
})
