import { accounts } from './vi/accounts'
import { admin } from './vi/admin'
import { automation } from './vi/automation'
import { chart } from './vi/chart'
import { chat } from './vi/chat'
import { connect } from './vi/connect'
import { dashboard } from './vi/dashboard'
import { data } from './vi/data'
import { form } from './vi/form'
import { log } from './vi/log'
import { mobile } from './vi/mobile'
import { setup } from './vi/setup'
import { signIn } from './vi/sign-in'
import { usage } from './vi/usage'
import { work } from './vi/work'

/** Tiếng Việt là bản gốc. Các ngôn ngữ khác phải có đủ đúng những khóa này. */
export const vi = {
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

export type MessageKey = keyof typeof vi
