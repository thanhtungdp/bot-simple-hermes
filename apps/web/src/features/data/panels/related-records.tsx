import { dataApi } from '@simple/chat-core'
import type { RelatedGroup } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../../app/locale'

/** Các dòng ở bảng khác đang nhắc tới dòng này, ví dụ mọi đơn của một khách. */
export function RelatedRecords({ tableId, id }: { tableId: string; id: string }) {
  const { t, locale } = useLocale()
  const [groups, setGroups] = useState<RelatedGroup[]>([])
  useEffect(() => {
    let current = true
    dataApi.related(tableId, id).then(
      (found) => current && setGroups(found.groups),
      () => {},
    )
    return () => {
      current = false
    }
  }, [tableId, id])
  return groups.map((group) => (
    <section key={group.fieldId} className="flex flex-col gap-1.5">
      <h3 className="font-semibold">{group.tableName}</h3>
      <p className="text-[13px] text-muted">
        {t('data.relatedIn', {
          base: group.baseName,
          count: formatNumber(group.count, locale),
        })}
      </p>
      {group.items.map((item) => (
        <Link
          key={item.id}
          to={`/data/${group.tableId}/r/${item.id}`}
          className="flex min-h-11 items-center rounded-xl border-[1.5px] border-line px-3 hover:bg-hover"
        >
          <span className="truncate">{item.title || t('data.unnamed')}</span>
        </Link>
      ))}
    </section>
  ))
}
