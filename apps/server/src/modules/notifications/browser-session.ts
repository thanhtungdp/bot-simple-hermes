import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'

export function browserSession({ sessionId }: Principal): string {
  if (sessionId) return sessionId
  throw new AppError('forbidden', 'Chỉ trình duyệt hoặc app đang đăng nhập mới nhận được thông báo')
}
