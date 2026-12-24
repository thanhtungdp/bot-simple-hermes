import { admin } from './vi/admin'
import { chat } from './vi/chat'
import { setup } from './vi/setup'

/** Tiếng Việt là bản gốc. Các ngôn ngữ khác phải có đủ đúng những khóa này. */
export const vi = { ...chat, ...admin, ...setup }

export type MessageKey = keyof typeof vi
