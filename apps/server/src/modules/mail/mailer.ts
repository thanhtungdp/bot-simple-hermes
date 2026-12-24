import type { Db, Tx } from '@simple/db'
import { createTransport } from 'nodemailer'
import type { Services } from '../../platform/services'
import { readSetting } from '../../platform/settings'
import { type MailContent, renderMail } from './template'

const TIMEOUT_MS = 10_000
/** Cổng dành cho SMTP mã hóa ngay từ đầu. Các cổng khác nâng cấp lên mã hóa bằng STARTTLS. */
const TLS_PORT = 465

type MailConfig = NonNullable<Awaited<ReturnType<typeof readSetting<'mail'>>>>

export const canSendMail = async (db: Db | Tx) => (await readSetting(db, 'mail')) !== null

export async function deliver(
  { secrets }: Services,
  config: MailConfig,
  sender: string,
  mail: MailContent & { to: string },
) {
  const { host, port, username, password } = config
  const transport = createTransport({
    host,
    port,
    secure: port === TLS_PORT,
    // Có mật khẩu thì không bao giờ gửi qua đường chưa mã hóa.
    requireTLS: Boolean(password) && port !== TLS_PORT,
    auth: password ? { user: username, pass: secrets.open(password) } : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  })
  try {
    await transport.sendMail({
      from: { name: sender, address: config.from },
      to: mail.to,
      subject: mail.subject,
      ...renderMail(mail, sender),
    })
  } finally {
    transport.close()
  }
}

export const senderName = async (db: Db | Tx) =>
  (await readSetting(db, 'organization')).name || 'Simple'

/** Chưa cài gửi thư thì trả về `false`. Gửi hỏng thì ném lỗi. */
export async function sendMail(
  services: Services,
  db: Db | Tx,
  mail: MailContent & { to: string },
): Promise<boolean> {
  const config = await readSetting(db, 'mail')
  if (!config) return false
  await deliver(services, config, await senderName(db), mail)
  return true
}
