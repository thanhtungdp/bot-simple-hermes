import { z } from 'zod'

export const VoiceStatus = z.object({
  mode: z
    .enum(['live', 'turns', 'none'])
    .describe('`live`: nói chuyện liền mạch. `turns`: nghe, trả lời rồi đọc lại từng câu.'),
  voice: z.string().nullable().describe('Tên giọng đọc, ví dụ `vi-VN-HoaiMyNeural`.'),
})
export type VoiceStatus = z.infer<typeof VoiceStatus>

export const LiveCall = z.object({
  sdp: z.string().describe('Lời đáp WebRTC, giữ nguyên từng ký tự.'),
  dialect: z.enum(['standard', 'frameless']),
  releaseId: z.string().nullable().describe('Gửi lại qua `voice.close` khi gác máy.'),
})
export type LiveCall = z.infer<typeof LiveCall>
