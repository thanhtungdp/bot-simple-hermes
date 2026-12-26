import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'

export interface SecretBox {
  seal: (plain: string) => string
  open: (sealed: string) => string
  /** Mã ngắn không đoán được cho một nội dung. `purpose` để mã nơi này không dùng được ở nơi khác. */
  sign: (purpose: string, text: string) => string
}

/** Mã hóa AES-256-GCM cho bí mật cần đọc lại, ví dụ khóa ký webhook và khóa Hermes. */
export function createSecretBox(base64Key: string): SecretBox {
  const key = Buffer.from(base64Key, 'base64')
  return {
    seal: (plain) => {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
      return `v1.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')}`
    },
    open: (sealed) => {
      const [version, data] = sealed.split('.')
      if (version !== 'v1' || !data) throw new Error('Dữ liệu mã hóa không đúng định dạng')
      const bytes = Buffer.from(data, 'base64url')
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
      decipher.setAuthTag(bytes.subarray(12, 28))
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8')
    },
    sign: (purpose, text) =>
      createHmac('sha256', key).update(`${purpose}:${text}`).digest('base64url').slice(0, 22),
  }
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url')

/** Chỉ dùng cho mã ngẫu nhiên đủ dài. Mật khẩu người dùng phải dùng hàm băm chậm. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
