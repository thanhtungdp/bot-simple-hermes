import { accounts, sessions, users, uuidv7, verifications } from '@simple/db'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { emailOTP } from 'better-auth/plugins/email-otp'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { findActiveUser } from '../users'
import { CODE_MINUTES } from './code-mail'
import { socialProviders } from './providers'
import { sendCode } from './send-code'
import { methodOf, recordSession } from './sign-ins'

export const CLIENT_IP_HEADER = 'x-simple-client-ip'
export const MIN_PASSWORD = 10

const DAY = 86_400

export function createAuth(services: Services, log: Pick<Logger, 'error' | 'warn'>) {
  const { db, config } = services
  return betterAuth({
    baseURL: config.PUBLIC_URL,
    basePath: '/auth',
    secret: config.APP_SECRET,
    trustedOrigins: [new URL(config.PUBLIC_URL).origin],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    user: {
      additionalFields: {
        role: { type: 'string', required: true, input: false },
        locale: { type: 'string', required: true, input: false },
        disabledAt: { type: 'date', required: false, input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      // Tài khoản chỉ được tạo qua link thiết lập hoặc lời mời.
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD,
    },
    socialProviders: socialProviders(config),
    account: {
      // Chỉ cần biết người đó là ai, không giữ gì để truy cập tài khoản Google hay Microsoft.
      updateAccountOnSignIn: false,
      accountLinking: { enabled: true, allowDifferentEmails: false },
    },
    onAPIError: { errorURL: new URL('/login', config.PUBLIC_URL).href },
    plugins: [
      emailOTP({
        disableSignUp: true,
        otpLength: 6,
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: 'hashed',
        // Không chờ gửi xong, nếu không thời gian trả lời sẽ lộ ra email nào có tài khoản.
        sendVerificationOTP: async ({ email, otp }) => {
          sendCode(services, email, otp).catch((error) =>
            log.warn({ code: error?.code }, 'Chưa gửi được mã đăng nhập'),
          )
        },
      }),
    ],
    databaseHooks: {
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
      },
      session: {
        create: {
          before: async (session, context) => {
            if (!(await findActiveUser(db, session.userId))) {
              await recordSession(services, log, session, methodOf(context), 'disabled')
              throw new APIError('FORBIDDEN', {
                code: 'account_disabled',
                message: 'Tài khoản đang bị khóa',
              })
            }
          },
          after: async (session, context) =>
            recordSession(services, log, session, methodOf(context), 'ok'),
        },
      },
    },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: Object.fromEntries(
        ['/sign-in/email', '/sign-in/email-otp', '/email-otp/send-verification-otp'].map((path) => [
          path,
          { window: 60, max: 10 },
        ]),
      ),
    },
    advanced: {
      cookiePrefix: 'simple',
      useSecureCookies: config.PUBLIC_URL.startsWith('https://'),
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      database: { generateId: () => uuidv7() },
    },
    telemetry: { enabled: false },
    logger: { disabled: true },
  })
}

export type Auth = ReturnType<typeof createAuth>
