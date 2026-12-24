import type { SignInProvider } from '@simple/contracts'
import type { BetterAuthOptions } from 'better-auth'
import { z } from 'zod'
import type { Config } from '../../platform/config'

type Providers = NonNullable<BetterAuthOptions['socialProviders']>

/** Mọi tài khoản cá nhân Microsoft mang mã này, và Microsoft đã kiểm tra email của họ. */
const PERSONAL_TENANT = '9188040d-6c67-4c5b-b112-36a304b66dad'
const SCOPE = ['openid', 'profile', 'email']

const Claims = z.object({
  tid: z.string().optional().catch(undefined),
  email: z.string().optional().catch(undefined),
  preferred_username: z.string().optional().catch(undefined),
  xms_edov: z.unknown().optional(),
})

/**
 * Quản trị của một công ty bất kỳ trên Microsoft tự gõ được email cho nhân viên của họ, nên email
 * chỉ đáng tin khi thuộc đúng công ty đã cấu hình, là tài khoản cá nhân, hoặc được Microsoft xác
 * nhận tên miền (`xms_edov`). Email không tin được thì không được nối vào tài khoản có sẵn.
 */
export function readMicrosoftEmail(profile: object, tenant: string) {
  const claims = Claims.parse(profile)
  const own = claims.tid === tenant
  const trusted =
    own ||
    claims.tid === PERSONAL_TENANT ||
    [true, 1, '1', 'true'].includes(claims.xms_edov as string)
  const email = claims.email ?? (own ? claims.preferred_username : undefined)
  return { email, emailVerified: Boolean(email) && trusted }
}

/** Chỉ những nơi đã điền đủ cấu hình. Không nơi nào được tự tạo tài khoản mới. */
export function socialProviders(config: Config): Providers {
  const providers: Providers = {}
  if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: config.GOOGLE_CLIENT_ID,
      clientSecret: config.GOOGLE_CLIENT_SECRET,
      prompt: 'select_account',
      disableSignUp: true,
    }
  }
  if (config.MICROSOFT_CLIENT_ID && config.MICROSOFT_CLIENT_SECRET) {
    providers.microsoft = {
      clientId: config.MICROSOFT_CLIENT_ID,
      clientSecret: config.MICROSOFT_CLIENT_SECRET,
      tenantId: config.MICROSOFT_TENANT_ID,
      prompt: 'select_account',
      disableSignUp: true,
      disableDefaultScope: true,
      scope: SCOPE,
      disableProfilePhoto: true,
      mapProfileToUser: (profile) => readMicrosoftEmail(profile, config.MICROSOFT_TENANT_ID),
    }
  }
  return providers
}

export const enabledProviders = (config: Config) =>
  Object.keys(socialProviders(config)) as SignInProvider[]
