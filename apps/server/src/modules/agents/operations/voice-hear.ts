import { Id } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { explain } from '../adapters'
import { assertVoice } from '../voice-access'

export const voiceHear = defineOperation({
  name: 'voice.hear',
  summary: 'Chép lời một câu nói trong cuộc gọi. Âm thanh không được lưu lại',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    mime: z.string().regex(/^audio\/[\w.+-]+$/),
    audio: z.base64().min(1).describe('Đoạn ghi âm dạng base64, tối đa khoảng 700 KB.'),
  }),
  output: z.object({ text: z.string() }),
  permission: 'chat.write',
  secretOutput: true,
  http: { method: 'POST', path: '/v1/conversations/:conversationId/voice/hear' },
  handler: async (ctx, { conversationId, mime, audio }) => {
    const { transcribe, endpoint } = await assertVoice(ctx, conversationId)
    const data = Buffer.from(audio, 'base64')
    if (data.length === 0) throw new AppError('bad_request', 'Đoạn ghi âm trống')
    const file = { name: 'call', mime, size: data.length, read: async () => data }
    return { text: (await explain(() => transcribe(endpoint, file))).trim() }
  },
})
