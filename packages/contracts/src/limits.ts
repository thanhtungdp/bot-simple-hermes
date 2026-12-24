/** Các hằng số không cần zod, để app dùng mà không phải tải theo cả thư viện kiểm tra dữ liệu. */
export const MAX_MESSAGE_LENGTH = 20_000
export const MAX_FILES_PER_MESSAGE = 10
/** Các cảm xúc thả được vào tin nhắn. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '🎉', '👀'] as const
/** Các mức tự xóa tin, tính bằng giờ. */
export const MESSAGE_TTLS = [24, 168, 2160] as const
export const ACTIVE_RUN_STATUSES = ['queued', 'running', 'waiting'] as const

const RANK = { member: 0, admin: 1, owner: 2 }
type RoleName = keyof typeof RANK
/** Chỉ quản lý và cấp được vai trò thấp hơn vai trò của mình. */
export const outranks = (actor: RoleName, target: RoleName) => RANK[actor] > RANK[target]
/** Số người hoặc bot thêm bớt trong một lần. */
export const MAX_CHANNEL_CHANGE = 200
