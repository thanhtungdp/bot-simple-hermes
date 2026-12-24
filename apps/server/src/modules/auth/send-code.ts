import { createTranslator } from '@simple/i18n'
import type { Services } from '../../platform/services'
import { sendMail } from '../mail'
import { findUserByEmail } from '../users'
import { codeMail } from './code-mail'

/** Better Auth chỉ gọi khi email có tài khoản. Không báo lỗi ra ngoài để người lạ không dò được. */
export async function sendCode(services: Services, email: string, code: string) {
  const user = await findUserByEmail(services.db, email)
  if (!user || user.disabledAt) return
  const mail = { to: user.email, ...codeMail(createTranslator(user.locale), code) }
  await sendMail(services, services.db, mail)
}
