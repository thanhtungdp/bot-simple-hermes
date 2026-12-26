import { accounts } from './en/accounts'
import { admin } from './en/admin'
import { automation } from './en/automation'
import { chat } from './en/chat'
import { connect } from './en/connect'
import { data } from './en/data'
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
  ...data,
  ...automation,
  ...log,
  ...signIn,
  ...connect,
  ...usage,
  ...mobile,
}
