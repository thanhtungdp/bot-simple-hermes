import { z } from 'zod'

export const VoiceStatus = z.object({
  mode: z
    .enum(['live', 'turns', 'none'])
    .describe('`live`: nói chuyện liền mạch. `turns`: nghe, trả lời rồi đọc lại từng câu.'),
  voice: z.string().nullable().describe('Tên giọng đọc, ví dụ `vi-VN-HoaiMyNeural`.'),
  missing: z
    .enum(['dashboard', 'setup'])
    .nullable()
    .describe(
      'Vì sao chưa gọi được. `dashboard`: Hermes đang nối bằng khóa API. `setup`: chưa có dịch vụ nghe hoặc đọc.',
    ),
})
export type VoiceStatus = z.infer<typeof VoiceStatus>

const Readiness = z.enum(['ready', 'off', 'account', 'install'])

export const VoiceCheck = z.object({
  live: z.boolean().describe('Máy chủ có tài khoản gọi liền mạch.'),
  provider: z.string().nullable(),
  voice: z.string().nullable(),
  hearing: Readiness.describe(
    'Nghe được chưa. `account`: thiếu khóa hoặc đăng nhập. `install`: thiếu phần mềm.',
  ),
  speaking: Readiness.describe('Đọc thành tiếng được chưa.'),
  hearingService: z.string().nullable().describe('Dịch vụ nghe đang chọn.'),
  hearingLanguage: z.string().nullable().describe('Trống là tự đoán ngôn ngữ.'),
  localModel: z.string().nullable().describe('Cỡ mô hình khi Hermes tự chép lời.'),
  install: z.object({
    state: z.enum(['idle', 'running', 'failed']),
    line: z.string().nullable(),
  }),
})
export type VoiceCheck = z.infer<typeof VoiceCheck>

export const LiveCall = z.object({
  sdp: z.string().describe('Lời đáp WebRTC, giữ nguyên từng ký tự.'),
  dialect: z.enum(['standard', 'frameless']),
  releaseId: z.string().nullable().describe('Gửi lại qua `voice.close` khi gác máy.'),
})
export type LiveCall = z.infer<typeof LiveCall>
