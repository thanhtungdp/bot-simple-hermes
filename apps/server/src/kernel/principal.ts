import type { Permission } from '@simple/contracts'

/** Bên đang gọi: người dùng, khóa API, link nhận webhook, biểu mẫu công khai, mã của bot hoặc chính hệ thống. */
export interface Principal {
  kind: 'user' | 'apiKey' | 'inboundHook' | 'form' | 'bot' | 'system'
  id: string
  /** Người mà lời gọi này đại diện. Khóa API luôn đại diện cho người đã tạo ra nó. */
  userId: string | null
  name: string
  /** Chỉ có khi gọi từ một phiên đăng nhập trên trình duyệt. */
  sessionId?: string
  permissions: ReadonlySet<Permission>
}
