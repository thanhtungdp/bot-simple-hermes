import type { Translate } from '@simple/i18n'
import { ApiError } from '../../lib/api'
import { describeError } from '../../lib/describe-error'

export type SignInWay = 'password' | 'code'

export function describeSignInError(t: Translate, error: unknown, way: SignInWay) {
  if (!error) return undefined
  const status = error instanceof ApiError ? error.status : 0
  if (way === 'password' && [400, 401].includes(status)) return t('login.wrong')
  if (way === 'code' && status === 400) return t('login.wrongCode')
  if (status === 403) return t(way === 'code' ? 'login.codeUsedUp' : 'login.disabled')
  return describeError(t, error)
}

/** Lý do Google hoặc Microsoft đưa người dùng về lại trang đăng nhập, nằm trong địa chỉ trang. */
export function describeReturn(t: Translate, search: string) {
  const reason = new URLSearchParams(search).get('error')
  if (!reason) return undefined
  if (reason === 'account_disabled') return t('login.disabled')
  if (reason === 'signup_disabled') return t('login.noAccount')
  if (reason === 'account_not_linked') return t('login.emailUnproven')
  if (reason === 'email_not_found') return t('login.emailMissing')
  return t('login.returnFailed')
}
