import { api } from '@simple/chat-core'
import type { AuditEntry } from '@simple/contracts'
import { type MessageKey, momentLabel } from '@simple/i18n'
import { Select } from '@simple/ui-web'
import { useCallback, useState } from 'react'
import { useLocale } from '../../app/locale'
import { HistoryList, HistoryRow } from './history-list'

/** Nhật ký thao tác của một người, hoặc của cả công ty khi không chọn ai. */
export function AuditList({ userId }: { userId?: string }) {
  const { t, locale } = useLocale()
  const [area, setArea] = useState<'admin' | 'all'>(userId ? 'all' : 'admin')
  const load = useCallback(
    (page: { before?: string; limit: number }) => api.audit({ ...page, userId, area }),
    [userId, area],
  )
  const nameOf = ({ operation }: AuditEntry) => t(`log.${operation}` as MessageKey)
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <p className="min-w-52 flex-1 text-[13px] text-muted">{t('history.privacy')}</p>
        <Select
          compact
          label={t('history.scope')}
          options={[
            { value: 'all', label: t('history.scopeAll') },
            { value: 'admin', label: t('history.scopeAdmin') },
          ]}
          value={area}
          onChange={setArea}
        />
      </div>
      <HistoryList
        load={load}
        render={(item) => {
          const who = item.userName ?? t('history.system')
          const denied = item.outcome === 'denied' && t('history.denied')
          const source = item.source !== 'app' && t(`history.source.${item.source}`)
          const target = item.targetName !== item.userName && item.targetName
          return (
            <HistoryRow
              title={[nameOf(item), target].filter(Boolean).join(': ')}
              detail={[!userId && who, denied, source].filter(Boolean).join(', ')}
              time={momentLabel(item.createdAt, locale)}
              bad={item.outcome === 'denied'}
            />
          )
        }}
      />
    </>
  )
}
