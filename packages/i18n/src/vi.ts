import { accounts } from './vi/accounts'
import { admin } from './vi/admin'
import { chat } from './vi/chat'
import { connect } from './vi/connect'
import { log } from './vi/log'
import { mobile } from './vi/mobile'
import { setup } from './vi/setup'
import { signIn } from './vi/sign-in'
import { usage } from './vi/usage'

/** Tiếng Việt là bản gốc. Các ngôn ngữ khác phải có đủ đúng những khóa này. */
export const vi = {
  ...chat,
  ...admin,
  ...setup,
  ...accounts,
  ...log,
  ...signIn,
  ...connect,
  ...usage,
  ...mobile,
}

export type MessageKey = keyof typeof vi
