import { dataApi } from '@simple/chat-core'
import type { RelatedGroup } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { useEffect, useState } from 'react'
import { useGo } from '../../lib/go'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Card } from '../../ui/screen'
import { Txt } from '../../ui/text'

const ROW = { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8 } as const

/** Các dòng ở bảng khác đang nhắc tới dòng này, ví dụ mọi đơn của một khách. */
export function RelatedRecords({ tableId, id }: { tableId: string; id: string }) {
  const { t, locale } = useLocale()
  const go = useGo()
  const { muted } = useLook()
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
    <Card key={group.fieldId} title={`${group.tableName} (${formatNumber(group.count, locale)})`}>
      {group.items.map((item) => (
        <Press
          key={item.id}
          onPress={() => go.record({ tableId: group.tableId, id: item.id })}
          style={ROW}
        >
          <Txt numberOfLines={1} style={{ flex: 1 }}>
            {item.title || t('data.unnamed')}
          </Txt>
          <Icon name="next" size={16} color={muted} />
        </Press>
      ))}
    </Card>
  ))
}
