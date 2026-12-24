import { z } from 'zod'

export const ScreenStatus = z.object({
  installed: z.boolean(),
  running: z.boolean(),
  blocker: z.string().nullable().describe('Lý do chưa bật được lúc này.'),
  installCommand: z.string().nullable().describe('Lệnh cài phần còn thiếu trên máy chủ Hermes.'),
  autoStart: z.boolean().describe('Bot tự bật màn hình khi cần.'),
})
export type ScreenStatus = z.infer<typeof ScreenStatus>

/**
 * Đường `/ws/screen/<mã bot>`: khung nhị phân là hình và chuột phím theo chuẩn RFB, khung chữ là
 * các thông báo dưới đây.
 */
export interface ScreenNotice {
  /** Ai đang cầm chuột. */
  holder: 'bot' | 'me' | 'other'
  /** Tên người đang cầm, khi biết. */
  name: string | null
  /** Thao tác vừa rồi không được. */
  error?: string
}
export type ScreenCommand = 'take' | 'handBack'
