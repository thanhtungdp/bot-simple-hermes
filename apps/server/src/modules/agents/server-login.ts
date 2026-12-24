import type { AgentServerKind } from '@simple/contracts'
import { z } from 'zod'

export const ServerLogin = z.discriminatedUnion('method', [
  z.object({
    method: z.literal('password'),
    username: z.string().trim().min(1).max(200),
    password: z.string().min(1).max(1024),
  }),
  z.object({ method: z.literal('key'), key: z.string().trim().min(1).max(500) }),
])
export type ServerLogin = z.infer<typeof ServerLogin>

/** Mật khẩu là của dashboard, khóa là của API server. */
export const kindOf = ({ method }: ServerLogin): AgentServerKind =>
  method === 'password' ? 'hermes' : 'hermes-api'

/** Người dùng hay dán nguyên địa chỉ trang đăng nhập, nên bỏ phần đuôi. */
export const ServerUrl = z
  .url({ protocol: /^https?$/ })
  .max(500)
  .transform((value) => {
    const { origin, pathname } = new URL(value)
    return origin + pathname.replace(/\/login\/?$/, '').replace(/\/+$/, '')
  })
