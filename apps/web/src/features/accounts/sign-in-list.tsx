import { api } from '@simple/chat-core'
import { momentLabel } from '@simple/i18n'
import { useCallback } from 'react'
import { useLocale } from '../../app/locale'
import { deviceName } from './device'
import { HistoryList, HistoryRow } from './history-list'

/** Lịch sử đăng nhập của một người, hoặc của cả công ty khi không chọn ai. */
export function SignInList({ userId }: { userId?: string }) {
  const { t, locale } = useLocale()
  const load = useCallback(
    (page: { before?: string; limit: number }) => api.signIns({ ...page, userId }),
    [userId],
  )
  return (
    <HistoryList
      load={load}
      render={(item) => {
        const device = deviceName(item.userAgent) || t('history.unknownDevice')
        const outcome = t(`history.${item.outcome}`)
        const way = item.method && item.method !== 'password' && t(`history.by.${item.method}`)
        return (
          <HistoryRow
            title={userId ? outcome : item.userName}
            detail={[!userId && outcome, way, device, item.ipAddress].filter(Boolean).join(', ')}
            time={momentLabel(item.createdAt, locale)}
            bad={item.outcome !== 'ok'}
          />
        )
      }}
    />
  )
}
