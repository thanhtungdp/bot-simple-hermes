import type { Permission } from '@simple/contracts'

/** Bên đang gọi: người dùng, khóa API, link nhận webhook hoặc chính hệ thống. */
export interface Principal {
  kind: 'user' | 'apiKey' | 'inboundHook' | 'system'
  id: string
  /** Người mà lời gọi này đại diện. Khóa API luôn đại diện cho người đã tạo ra nó. */
  userId: string | null
  name: string
  permissions: ReadonlySet<Permission>
}
