import {
  type DataState,
  dataStoreOf,
  describeError,
  linkTargets,
  type NameOf,
  type RowsQuery,
  rowsOf,
  shapeOf,
  type TableRows,
  warmLinks,
} from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { create, useStore } from 'zustand'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { toast } from '../../ui/toast'

export const useDataStore = () => dataStoreOf(useEngine())
export const useData = <T>(select: (state: DataState) => T): T =>
  useStore(useDataStore().store, select)

/** Tên của người hoặc bot trong cột Người. */
export function useNameOf(): NameOf {
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const me = useMe()
  return useCallback(
    (id) =>
      people[id]?.name ??
      agents.find((agent) => agent.id === id)?.name ??
      (me.id === id ? me.name : undefined),
    [people, agents, me],
  )
}

/** Khung của bảng: cột, cách xem, quyền. Có người sửa cột thì tự cập nhật. `null` là không còn. */
export function useTable(id: string): Table | null | undefined {
  const engine = useEngine()
  const store = useDataStore()
  const table = useData((state) => state.tables[id])
  useEffect(() => {
    void store.refreshTable(id)
    return engine.onData((event) => {
      if (event.type === 'tables' || event.type === 'resync') void store.refreshTable(id)
    })
  }, [engine, store, id])
  return table
}

/** Cách xem đang chọn ở từng bảng, để ra ngoài rồi vào lại vẫn đúng chỗ. */
export const useLastView = create<Record<string, string>>(() => ({}))

/**
 * Các dòng đang giữ của một bảng. Danh sách và trang của từng dòng dùng chung một bản, nên sửa xong
 * quay lại là danh sách đã đổi.
 */
export function useTableRows(tableId: string): TableRows {
  const store = useDataStore()
  const { t } = useLocale()
  return useMemo(
    () => rowsOf(store, tableId, (error) => toast(describeError(t, error))),
    [store, tableId, t],
  )
}

const dependsOn = ({ id, fields }: Table, changed: string) =>
  id === changed || fields.some(({ formula }) => formula?.tables.includes(changed))

/** Gọi khi dòng của bảng, hoặc của bảng mà công thức đang tính theo, vừa đổi. */
export function useTableChanges(table: Table, onChange: () => void) {
  const engine = useEngine()
  const latest = useRef({ table, onChange })
  useEffect(() => {
    latest.current = { table, onChange }
  })
  useEffect(
    () =>
      engine.onData((event) => {
        const ours = event.type === 'records' && dependsOn(latest.current.table, event.tableId)
        if (ours || event.type === 'resync') latest.current.onChange()
      }),
    [engine],
  )
}

/** Mở danh sách theo bộ lọc. Chỉ hỏi lại máy chủ khi nội dung câu hỏi thật sự đổi. */
export function useOpenRows(table: Table, query: RowsQuery): TableRows {
  const rows = useTableRows(table.id)
  const key = JSON.stringify(query)
  // biome-ignore lint/correctness/useExhaustiveDependencies: số dòng ước lượng đổi thì không mở lại
  useEffect(() => rows.open(JSON.parse(key), table.count), [rows, key])
  const shape = shapeOf(table)
  useEffect(() => rows.fit(shape), [rows, shape])
  useTableChanges(table, () => rows.refresh())
  useEffect(() => () => rows.close(), [rows])
  return rows
}

/** Lấy sẵn các dòng để chọn vào cột liên kết, sau khi bảng đã hiện xong. */
export function useWarmLinks(table: Table) {
  const store = useDataStore()
  const targets = table.level === 'edit' ? linkTargets(table) : ''
  useEffect(() => {
    if (!targets) return
    const timer = setTimeout(() => warmLinks(store, targets.split(',')), 700)
    return () => clearTimeout(timer)
  }, [store, targets])
}
