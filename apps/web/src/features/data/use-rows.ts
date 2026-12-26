import { dataApi, describeError, type RowsQuery, TableRows } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'

/** Giữ các dòng của một bảng đang mở, nghe thay đổi của người khác. */
export function useRows(table: Table, query: RowsQuery): TableRows {
  const { t } = useLocale()
  const [rows] = useState(
    () => new TableRows(table.id, dataApi, (error) => toast(describeError(t, error))),
  )
  const key = JSON.stringify(query)
  // Chỉ hỏi lại máy chủ khi nội dung câu hỏi thật sự đổi.
  useEffect(() => rows.open(JSON.parse(key), table.count), [rows, key])
  useTableChanges(table.id, () => rows.refresh())
  useEffect(() => () => rows.close(), [rows])
  return rows
}

/** Gọi khi dòng của bảng vừa đổi, hoặc vừa có mạng trở lại. */
export function useTableChanges(tableId: string, onChange: () => void) {
  const engine = useEngine()
  const [latest] = useState({ onChange })
  latest.onChange = onChange
  useEffect(
    () =>
      engine.onData((event) => {
        const ours = event.type === 'records' && event.tableId === tableId
        if (ours || event.type === 'resync') latest.onChange()
      }),
    [engine, tableId, latest],
  )
}
