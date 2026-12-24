import { z } from 'zod'

export const ScreenStatus = z.object({
  installed: z.boolean(),
  running: z.boolean(),
  blocker: z.string().nullable().describe('Lý do chưa bật được lúc này.'),
  setup: z
    .enum(['install', 'sandbox', 'manual', 'unsupported'])
    .nullable()
    .describe(
      'Trống khi đã cài. `install`: cài được bằng `screens.install`. `sandbox`: phải đổi image của hộp cát. `manual`: phải cài tay. `unsupported`: không phải Linux.',
    ),
  installCommand: z
    .string()
    .nullable()
    .describe('Lệnh cài phần còn thiếu, chạy bằng quyền root trên máy chủ Hermes.'),
  autoStart: z.boolean().describe('Bot tự bật màn hình khi cần.'),
})
export type ScreenStatus = z.infer<typeof ScreenStatus>

export const ScreenInstall = z.object({
  state: z
    .enum(['idle', 'running', 'done', 'needsRoot', 'needsPassword', 'failed', 'lost'])
    .describe(
      '`needsRoot`: Hermes không có quyền quản trị, thường là đang chạy bằng Docker. `needsPassword`: máy chủ đòi mật khẩu sudo. `lost`: mất kết nối nên chưa rõ kết quả.',
    ),
  line: z.string().nullable().describe('Dòng mới nhất mà trình cài in ra.'),
})
export type ScreenInstall = z.infer<typeof ScreenInstall>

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
