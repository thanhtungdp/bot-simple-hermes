import { dataApi, describeError, localToday, type RowsQuery } from '@simple/chat-core'
import type { Condition, Table, TableRecord } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTableChanges } from '../use-rows'

const PAGE = 200
const MAX_PAGES = 3

/** Một dòng đang được dời sang ngày khác, hiện ở chỗ mới trước khi máy chủ trả lời. */
interface Moved {
  record: TableRecord
  saved: boolean
}

export const between = (field: string, from: string, to: string): Condition[] => [
  { field, op: 'gte', value: from },
  { field, op: 'lte', value: to },
]

/** Các dòng có ngày nằm trên tờ lịch đang xem. Quá đông thì chỉ tải một phần và đếm phần còn lại. */
export function useMonth(input: {
  table: Table
  query: RowsQuery
  by: string
  from: string
  to: string
}) {
  const { t } = useLocale()
  const { table, by, from, to } = input
  const [items, setItems] = useState<TableRecord[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [moved, setMoved] = useState<Moved[]>([])
  const [round, setRound] = useState(0)
  useTableChanges(table.id, () => setRound((now) => now + 1))
  const { filter, sorts, search } = input.query
  const key = JSON.stringify({ filter, sorts, search })

  useEffect(() => {
    let current = true
    const load = async () => {
      const scope = {
        ...JSON.parse(key),
        search: search || undefined,
        tableId: table.id,
        also: between(by, from, to),
        today: localToday(),
      }
      const found: TableRecord[] = []
      let full = true
      for (let page = 0; page < MAX_PAGES && full; page += 1) {
        const next = await dataApi.query({ ...scope, limit: PAGE, offset: page * PAGE })
        found.push(...next.items)
        full = next.items.length === PAGE
      }
      const { sorts: _, ...counted } = scope
      const { groups } = full ? await dataApi.summary({ ...counted, groupBy: by }) : { groups: [] }
      if (!current) return
      setItems(found)
      setCounts(Object.fromEntries(groups.map((group) => [group.key ?? '', group.count])))
      setMoved((now) => now.filter(({ saved }) => !saved))
    }
    const timer = setTimeout(
      () => load().catch((error) => current && toast(describeError(t, error))),
      round ? 300 : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [table.id, by, from, to, key, round])

  const days = useMemo(() => {
    const result = new Map<string, TableRecord[]>()
    const place = (record: TableRecord) => {
      const day = String(record.fields[by])
      result.set(day, [...(result.get(day) ?? []), record])
    }
    for (const record of items) {
      if (!moved.some((item) => item.record.id === record.id)) place(record)
    }
    for (const { record } of moved) place(record)
    return result
  }, [items, moved, by])

  const move = async (record: TableRecord, day: string, save: () => Promise<boolean>) => {
    const next = { ...record, fields: { ...record.fields, [by]: day } }
    setMoved((now) => [
      ...now.filter((item) => item.record.id !== record.id),
      { record: next, saved: false },
    ])
    const saved = await save()
    setMoved((now) =>
      now.flatMap((item) => (item.record !== next ? item : saved ? { ...item, saved: true } : [])),
    )
    if (saved) setRound((now) => now + 1)
  }
  return { days, move, countOn: (day: string) => counts[day] ?? days.get(day)?.length ?? 0 }
}
