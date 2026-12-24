import { z } from 'zod'
import { Id } from './common'

/** Nơi khác mà người dùng có thể đăng nhập bằng tài khoản của họ. */
export const SignInProvider = z.enum(['google', 'microsoft'])
export type SignInProvider = z.infer<typeof SignInProvider>

/** Phần ai mở trang đăng nhập cũng thấy, nên không chứa gì riêng tư. */
export const Organization = z.object({
  /** Trống khi chưa đặt, app hiện tên Simple. */
  name: z.string(),
  /** Mã logo, đổi logo là đổi mã. */
  logo: Id.nullable(),
  /** Máy chủ gửi được email, nên người dùng nhận được mã đăng nhập và link đặt lại mật khẩu. */
  mail: z.boolean(),
  /** Các nút đăng nhập khác, có khi quản trị đã cấu hình. */
  providers: z.array(SignInProvider),
})
export type Organization = z.infer<typeof Organization>

/** Máy chủ gửi thư. Mật khẩu chỉ đi vào, không bao giờ trả ra. */
export const MailSettings = z.object({
  host: z.string().trim().min(1).max(200),
  port: z.number().int().min(1).max(65_535),
  username: z.string().trim().max(200),
  from: z.email().max(200),
})
export type MailSettings = z.infer<typeof MailSettings>

/** Ảnh gửi kèm trong JSON dạng base64. App thu nhỏ ảnh trước khi gửi. */
export const InlineImage = z.base64().min(1).max(900_000, 'Ảnh quá lớn, hãy chọn ảnh khác')
