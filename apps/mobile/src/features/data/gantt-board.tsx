import {
  cellText,
  type FromBoard,
  type GanttFields,
  type GanttScale,
  type TableRows,
} from '@simple/chat-core'
import type { CellInput, Table } from '@simple/contracts'
import { useMemo, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create, useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { BoardFrame } from './board-frame'
import { useNameOf } from './use-data'

/** Gửi sẵn chừng này dòng mỗi phía, để cuộn đều tay thì không gặp dòng trống. */
const SPARE = 40
const useScales = create<Record<string, GanttScale>>(() => ({}))

/** Dòng thời gian của một bảng. Dòng nằm ở app, trang chỉ nhận những dòng quanh chỗ đang xem. */
export function GanttBoard(props: {
  table: Table
  rows: TableRows
  viewId: string
  by: GanttFields
  onOpen: (id: string) => void
  onAdd: (cells: Record<string, CellInput>) => void
}) {
  // Dòng nằm ngoài React: để React Compiler tự nhớ thì nó bỏ `version`, dòng vừa tải về không hiện ra.
  'use no memo'
  const { locale } = useLocale()
  const nameOf = useNameOf()
  const { bottom } = useSafeAreaInsets()
  const { table, rows, viewId, by, onOpen, onAdd } = props
  const scale = useScales((state) => state[viewId]) ?? 'week'
  const count = useStore(rows.store, (state) => state.count)
  const round = useStore(rows.store, (state) => state.round)
  const version = useStore(rows.store, (state) => state.version)
  const [seen, setSeen] = useState({ from: 0, to: 30 })
  const [primary] = table.fields
  const editable = table.level === 'edit'
  const head = primary?.name ?? ''
  const gantt = useMemo(
    () => ({ by, head, count, round, editable, scale, opened: null }),
    [by, head, count, round, editable, scale],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` là lúc có dòng vừa đổi
  const slice = useMemo(() => {
    const from = Math.max(0, seen.from - SPARE)
    const items = []
    for (let index = from; index <= seen.to + SPARE; index += 1) {
      const record = rows.rowAt(index)
      if (!record) {
        // Đoạn đầu chưa tải xong thì bỏ qua, còn sau đó phải liền nhau để đúng số thứ tự.
        if (items.length > 0) break
        continue
      }
      const title = primary ? cellText(primary, record.fields[primary.id], nameOf, locale) : ''
      items.push({ index, record, title })
    }
    return {
      from: items[0]?.index ?? from,
      items: items.map(({ record, title }) => ({ record, title })),
    }
  }, [rows, seen, version, round, primary, nameOf, locale])

  const hear = (message: FromBoard) => {
    if (message.type === 'show') {
      rows.show(Math.max(0, message.from - SPARE), message.to + SPARE)
      setSeen({ from: message.from, to: message.to })
    }
    if (message.type === 'edit') {
      const record = rows.find(message.id)
      if (record) void rows.edit(record, message.cells)
    }
    if (message.type === 'open') onOpen(message.id)
    if (message.type === 'add') onAdd(message.cells)
    if (message.type === 'scale') useScales.setState({ [viewId]: message.scale })
  }
  return <BoardFrame page="gantt" parts={{ gantt, slice, bottom }} onMessage={hear} />
}
