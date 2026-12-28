import type { FoundAgent, Open } from '../line'

/** Nơi một luồng thật sự đi tới trên máy này. */
export interface Target {
  /** Luôn là địa chỉ của chính máy này. */
  origin: string
  path: string
  headers: Record<string, string | string[]>
  /** Giao thức con của WebSocket, nơi nhiều agent nhận vé. */
  protocols?: string[]
}

/**
 * Mỗi loại agent một trình điều khiển, chỉ lo ba việc trên máy: tìm, bật và đăng nhập tại chỗ.
 * Phần dịch sang ngôn ngữ của từng agent nằm ở máy chủ Simple (`AgentAdapter`), nên sửa cách nói
 * chuyện với agent không phải cập nhật các máy đã nối.
 */
export interface AgentDriver {
  readonly kind: string
  /** Trống khi máy không có agent này. */
  find(): Promise<FoundAgent | undefined>
  /** Bật agent nếu cần, rồi gắn quyền dùng một lần cho đúng lời gọi này. */
  route(open: Open): Promise<Target>
  stop(): void
}
