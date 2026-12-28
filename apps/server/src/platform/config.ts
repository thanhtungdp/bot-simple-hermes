import { z } from 'zod'

const csv = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  )

const Env = z.object({
  DATABASE_URL: z.url(),
  APP_SECRET: z
    .base64()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'phải là 32 byte dạng base64'),
  PUBLIC_URL: z.url().default('http://localhost:8080'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().default(3000),
  /** Lối nội bộ từ api và worker tới các máy đang giữ đường dây. Không bao giờ mở ra ngoài. */
  LINE_URL: z.url({ protocol: /^http$/ }).default('http://127.0.0.1:3001'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  LOG_DIR: z.string().optional(),
  LOG_RETENTION_DAYS: z.coerce.number().int().min(1).default(14),
  AUDIT_RETENTION_DAYS: z.coerce.number().int().min(1).default(365),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(600),
  TRUST_PROXY: z.stringbool().default(false),
  WEBHOOK_ALLOW_INTERNAL: csv,
  MAX_FILE_MB: z.coerce.number().int().min(1).max(1024).default(100),
  S3_ENDPOINT: z.url().default('http://localhost:3900'),
  S3_REGION: z.string().default('garage'),
  S3_BUCKET: z.string().default('simple'),
  S3_ACCESS_KEY: z.string().default(''),
  S3_SECRET_KEY: z.string().default(''),
  /** Chứa bản sao lưu và trạng thái bảo trì, nằm trên đĩa của máy chủ. */
  DATA_DIR: z.string().default('/data'),
  /** Lệnh đứng trước pg_dump, pg_restore và psql, khi chúng không nằm sẵn trong máy. */
  PG_TOOLS_PREFIX: z.string().default(''),
  UPDATE_CHECK_URL: z
    .url()
    .default('https://raw.githubusercontent.com/thanhtungdp/bot-simple-hermes/main/package.json'),
  /** Đủ cả mã và khóa thì trang đăng nhập mới hiện nút tương ứng. */
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(''),
  MICROSOFT_CLIENT_ID: z.string().trim().default(''),
  MICROSOFT_CLIENT_SECRET: z.string().trim().default(''),
  MICROSOFT_TENANT_ID: z
    .union([z.uuid().toLowerCase(), z.enum(['common', 'organizations', 'consumers'])])
    .default('common'),
  MIGRATIONS_DIR: z.string().optional(),
})

export type Config = z.infer<typeof Env>

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''))
  const parsed = Env.safeParse(present)
  if (parsed.success) return parsed.data
  // Chỉ nêu tên biến sai, không in giá trị.
  const details = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')
  throw new Error(`Cấu hình chưa đúng:\n${details}`)
}
