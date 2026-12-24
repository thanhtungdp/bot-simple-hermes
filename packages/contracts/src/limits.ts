/** Các hằng số không cần zod, để app dùng mà không phải tải theo cả thư viện kiểm tra dữ liệu. */
export const MAX_MESSAGE_LENGTH = 20_000
export const MAX_FILES_PER_MESSAGE = 10
/** Các cảm xúc thả được vào tin nhắn. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '🎉', '👀'] as const
/** Phần của tin được trích dẫn đi kèm tin trả lời. */
export const QUOTE_LENGTH = 200
/** Các mức tự xóa tin, tính bằng giờ. */
/** Tin thoại dài nhất, tính bằng giây. */
export const MAX_VOICE_SECONDS = 600
/** Số giờ tin được giữ. */
export const MESSAGE_TTLS = [24, 168, 2160] as const
export const ACTIVE_RUN_STATUSES = ['queued', 'running', 'waiting'] as const

/** Số người hoặc bot thêm bớt trong một lần. */
export const MAX_CHANNEL_CHANGE = 200
