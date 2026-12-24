/** Các hằng số không cần zod, để app dùng mà không phải tải theo cả thư viện kiểm tra dữ liệu. */
export const MAX_MESSAGE_LENGTH = 20_000
export const ACTIVE_RUN_STATUSES = ['queued', 'running', 'waiting'] as const
