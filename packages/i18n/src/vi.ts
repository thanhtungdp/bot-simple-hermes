import { accounts } from './vi/accounts'
import { admin } from './vi/admin'
import { chat } from './vi/chat'
import { log } from './vi/log'
import { setup } from './vi/setup'

/** Tiếng Việt là bản gốc. Các ngôn ngữ khác phải có đủ đúng những khóa này. */
export const vi = { ...chat, ...admin, ...setup, ...accounts, ...log }

export type MessageKey = keyof typeof vi
