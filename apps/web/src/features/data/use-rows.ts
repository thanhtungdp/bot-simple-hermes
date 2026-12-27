import { describeError, type RowsQuery, rowsOf, shapeOf, type TableRows } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useDataStore } from './use-data'

/** Giữ các dòng của một bảng đang mở, nghe thay đổi của người khác. */
export function useRows(table: Table, query: RowsQuery): TableRows {
  const { t } = useLocale()
  const data = useDataStore()
  const [rows] = useState(() => {
    const lane = query.also && JSON.stringify(query.also)
    return rowsOf(data, table.id, (error) => toast(describeError(t, error)), lane)
  })
  const key = JSON.stringify(query)
  const shape = shapeOf(table)
  // Chỉ hỏi lại máy chủ khi nội dung câu hỏi thật sự đổi. Mở trước khi vẽ để không loé dòng của cách
  // xem trước đó.
  useLayoutEffect(() => rows.open(JSON.parse(key), table.count), [rows, key])
  useEffect(() => rows.fit(shape), [rows, shape])
  useTableChanges(table, () => rows.refresh())
  useLayoutEffect(() => () => rows.close(), [rows])
  return rows
}

const dependsOn = ({ id, fields }: Table, changed: string) =>
  id === changed || fields.some(({ formula }) => formula?.tables.includes(changed))

/** Gọi khi dòng của bảng, hoặc của bảng mà công thức đang tính theo, vừa đổi. */
export function useTableChanges(table: Table, onChange: () => void) {
  const engine = useEngine()
  const [latest] = useState({ onChange, table })
  Object.assign(latest, { onChange, table })
  useEffect(
    () =>
      engine.onData((event) => {
        const ours = event.type === 'records' && dependsOn(latest.table, event.tableId)
        if (ours || event.type === 'resync') latest.onChange()
      }),
    [engine, latest],
  )
}
