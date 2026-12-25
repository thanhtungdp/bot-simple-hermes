import type { Translate } from '@simple/i18n'
import { ApiError } from './api'
import { NetworkError } from './transport'

/** Câu báo lỗi cho người dùng. Lỗi máy chủ kèm mã theo dõi để tra trong log. */
export function describeError(t: Translate, error: unknown): string {
  if (error instanceof NetworkError) return t('error.network')
  if (!(error instanceof ApiError)) return t('error.unexpected')
  if (error.status === 429) return t('error.tooMany')
  if (error.status < 500) return error.issues[0]?.message || error.message || t('error.unexpected')
  const trace = error.traceId ? ` ${t('error.trace', { id: error.traceId })}` : ''
  return t('error.unexpected') + trace
}
