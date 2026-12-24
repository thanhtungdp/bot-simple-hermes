import { createHmac } from 'node:crypto'

/** Ký theo Standard Webhooks. Nhiều khóa cho ra nhiều chữ ký, bên nhận khớp một là đủ. */
export function signWebhook(secrets: string[], id: string, timestamp: number, body: string) {
  return secrets
    .map((secret) => {
      const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
      const mac = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')
      return `v1,${mac}`
    })
    .join(' ')
}
