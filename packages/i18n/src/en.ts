import { accounts } from './en/accounts'
import { admin } from './en/admin'
import { automation } from './en/automation'
import { chart } from './en/chart'
import { chat } from './en/chat'
import { connect } from './en/connect'
import { dashboard } from './en/dashboard'
import { data } from './en/data'
import { form } from './en/form'
import { log } from './en/log'
import { mobile } from './en/mobile'
import { setup } from './en/setup'
import { signIn } from './en/sign-in'
import { usage } from './en/usage'
import { work } from './en/work'
import type { MessageKey } from './vi'

export const en: Record<MessageKey, string> = {
  ...chat,
  ...chart,
  ...admin,
  ...setup,
  ...accounts,
  ...data,
  ...dashboard,
  ...form,
  ...automation,
  ...log,
  ...signIn,
  ...connect,
  ...usage,
  ...work,
  ...mobile,
}
