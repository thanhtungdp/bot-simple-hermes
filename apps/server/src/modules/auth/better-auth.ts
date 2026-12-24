import { accounts, sessions, users, uuidv7, verifications } from '@simple/db'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import type { Config } from '../../platform/config'
import type { Services } from '../../platform/services'
import { findActiveUser } from '../users'

export const CLIENT_IP_HEADER = 'x-simple-client-ip'
export const MIN_PASSWORD = 10

const DAY = 86_400

export function createAuth({ db, config }: Pick<Services, 'db'> & { config: Config }) {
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
    databaseHooks: {
      session: {
        create: {
          before: async ({ userId }) => {
            if (!(await findActiveUser(db, userId))) {
              throw new APIError('FORBIDDEN', { message: 'Tài khoản đang bị khóa' })
            }
          },
        },
      },
    },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: { '/sign-in/email': { window: 60, max: 10 } },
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
