import { Id, MAX_SPEAK_LENGTH } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain } from '../adapters'
import { assertVoice } from '../voice-access'

export const voiceSpeak = defineOperation({
  name: 'voice.speak',
  summary: 'Đọc một câu thành tiếng bằng giọng của bot',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    text: z.string().trim().min(1).max(MAX_SPEAK_LENGTH),
  }),
  output: z.object({ mime: z.string(), audio: z.string().describe('Âm thanh dạng base64.') }),
  permission: 'chat.write',
  secretOutput: true,
  http: { method: 'POST', path: '/v1/conversations/:conversationId/voice/speak' },
  handler: async (ctx, { conversationId, text }) => {
    const { voice, endpoint } = await assertVoice(ctx, conversationId)
    const { mime, data } = await explain(() => voice.speak(endpoint, text))
    return { mime, audio: data.toString('base64') }
  },
})
