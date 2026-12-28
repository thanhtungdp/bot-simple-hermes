import type { Permission } from '@simple/contracts'

/** Bên đang gọi: người dùng, khóa API, link nhận webhook, biểu mẫu công khai, máy đang nối, mã của bot hoặc chính hệ thống. */
export interface Principal {
  kind: 'user' | 'apiKey' | 'inboundHook' | 'form' | 'machine' | 'bot' | 'system'
  id: string
  /** Người mà lời gọi này đại diện: khóa API là người đã tạo ra nó, bot là người đã hỏi nó. */
  userId: string | null
  name: string
  /** Tên người đã hỏi, chỉ có khi bên gọi là bot. */
  askedBy?: string
  /** Gọi qua công cụ MCP bằng khóa API, nên coi như bot: không đọc dữ liệu gắn nhãn Mật. */
  byTool?: boolean
  /** Chỉ có khi gọi từ một phiên đăng nhập trên trình duyệt. */
  sessionId?: string
  permissions: ReadonlySet<Permission>
}
