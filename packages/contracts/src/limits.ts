/** Các hằng số không cần zod, để app dùng mà không phải tải theo cả thư viện kiểm tra dữ liệu. */
export const MAX_MESSAGE_LENGTH = 20_000
export const MAX_FILES_PER_MESSAGE = 10
/** Số nơi nhận trong một lần chuyển tiếp. */
export const MAX_FORWARD_TARGETS = 20
/** Các cảm xúc thả được vào tin nhắn. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '🎉', '👀'] as const
/** Phần của tin được trích dẫn đi kèm tin trả lời. */
export const QUOTE_LENGTH = 200
/** Tin thoại dài nhất, tính bằng giây. */
export const MAX_VOICE_SECONDS = 600
/** Chữ dài nhất trong một lần nhờ đọc thành tiếng. */
export const MAX_SPEAK_LENGTH = 1_000
/** Các giọng miễn phí của Edge TTS cho người dùng chọn. */
export const FREE_VOICES = [
  'vi-VN-HoaiMyNeural',
  'vi-VN-NamMinhNeural',
  'en-US-AriaNeural',
  'en-US-AndrewNeural',
] as const
/** Số giờ tin được giữ. */
export const MESSAGE_TTLS = [24, 168, 2160] as const
export const ACTIVE_RUN_STATUSES = ['queued', 'running', 'waiting'] as const

/** Số người hoặc bot thêm bớt trong một lần. */
export const MAX_CHANNEL_CHANGE = 200

/** Xem thống kê bot theo mấy ngày gần nhất. */
export const USAGE_PERIODS = [7, 30, 90] as const
