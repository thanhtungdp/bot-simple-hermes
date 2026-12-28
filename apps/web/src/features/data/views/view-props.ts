import type { RowsQuery, TableRows } from '@simple/chat-core'
import type { CellInput, Field, Table, TableRecord, ViewConfig } from '@simple/contracts'
import type { DragEvent } from 'react'

/** Những gì mọi kiểu xem dạng thẻ đều cần. */
export interface ViewProps {
  table: Table
  viewId: string
  /** Dòng của cả bảng. Mọi lần sửa đi qua đây để hoàn tác được. */
  rows: TableRows
  query: RowsQuery
  config: ViewConfig
  /** Đổi cách hiện, ví dụ kéo cột tên của Gantt rộng ra. */
  onConfig: (part: Partial<ViewConfig>) => void
  editable: boolean
  openedId: string | undefined
  pathOf: (id: string) => string
  onAdd: (fields?: Record<string, CellInput>) => void
}

/** Các cột hiện trên thẻ: bỏ cột tên, cột đang ẩn và cột dùng để chia nhóm. */
export const cardFields = (table: Table, config: ViewConfig, by?: string): Field[] =>
  table.fields.slice(1).filter(({ id }) => id !== by && !config.hidden.includes(id))

const KIND = 'application/x-simple-record'

export function startDrag(event: DragEvent, record: TableRecord, from: string) {
  event.dataTransfer.setData(KIND, JSON.stringify({ record, from }))
  event.dataTransfer.effectAllowed = 'move'
}
export const isRecordDrag = (event: DragEvent) => event.dataTransfer.types.includes(KIND)

/** Dòng vừa thả xuống, và nhóm nó rời khỏi. */
export function readDrop(event: DragEvent): { record: TableRecord; from: string } | undefined {
  const data = event.dataTransfer.getData(KIND)
  return data ? JSON.parse(data) : undefined
}
