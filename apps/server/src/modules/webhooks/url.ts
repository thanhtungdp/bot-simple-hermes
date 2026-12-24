import { z } from 'zod'

export const WebhookUrl = z
  .url({ protocol: /^https?$/ })
  .max(2000)
  .refine((value) => {
    const { username, password } = new URL(value)
    return !username && !password
  }, 'Không đặt tài khoản hoặc mật khẩu trong địa chỉ')
