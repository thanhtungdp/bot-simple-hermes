import { admin } from './en/admin'
import { chat } from './en/chat'
import { setup } from './en/setup'
import type { MessageKey } from './vi'

export const en: Record<MessageKey, string> = { ...chat, ...admin, ...setup }
