import { accounts } from './en/accounts'
import { admin } from './en/admin'
import { chat } from './en/chat'
import { connect } from './en/connect'
import { log } from './en/log'
import { mobile } from './en/mobile'
import { setup } from './en/setup'
import { signIn } from './en/sign-in'
import { usage } from './en/usage'
import type { MessageKey } from './vi'

export const en: Record<MessageKey, string> = {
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
