import { createECDH, hkdfSync } from 'node:crypto'
import type { Config } from '../../platform/config'

const CURVE = 'prime256v1'
const CURVE_ORDER = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551')

export interface VapidDetails {
  subject: string
  publicKey: string
  privateKey: string
}

/**
 * Cặp khóa để dịch vụ thông báo nhận ra bản cài này. Tính từ APP_SECRET nên người cài không phải
 * tạo hay sao lưu thêm khóa nào.
 */
export function vapidDetails(config: Config): VapidDetails {
  const secret = Buffer.from(config.APP_SECRET, 'base64')
  const seed = Buffer.from(hkdfSync('sha256', secret, '', 'simple web push v1', 48))
  const scalar = (BigInt(`0x${seed.toString('hex')}`) % (CURVE_ORDER - 1n)) + 1n
  const privateKey = Buffer.from(scalar.toString(16).padStart(64, '0'), 'hex')
  const ecdh = createECDH(CURVE)
  ecdh.setPrivateKey(privateKey)
  return {
    // Dịch vụ thông báo chỉ nhận https hoặc mailto. Địa chỉ http chỉ gặp khi chạy thử trên máy.
    subject: config.PUBLIC_URL.startsWith('https://')
      ? config.PUBLIC_URL
      : 'mailto:simple@example.com',
    publicKey: ecdh.getPublicKey('base64url'),
    privateKey: privateKey.toString('base64url'),
  }
}
