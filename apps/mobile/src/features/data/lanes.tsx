import { dataApi, localToday, type RowsQuery } from '@simple/chat-core'
import type { Condition, Field, Table } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../../state/locale'
import { Txt } from '../../ui/text'
import { ChoiceChip, PersonChip } from './chips'
import { type Pill, SidePills } from './side-pills'
import { useNameOf, useTableChanges } from './use-data'

/** Nhóm của các dòng chưa chọn gì. */
export const NO_LANE = ''
const WAIT_MS = 500

export const inLane = (field: string, lane: string): Condition[] =>
  lane === NO_LANE ? [{ field, op: 'empty' }] : [{ field, op: 'isAny', value: [lane] }]

/** Số dòng ở từng nhóm, theo bộ lọc đang dùng. */
function useCounts(table: Table, by: Field, { filter, search }: RowsQuery) {
  const [counts, setCounts] = useState<Record<string, number>>()
  const [round, setRound] = useState(0)
  useTableChanges(table, () => setRound((now) => now + 1))
  const scope = JSON.stringify({ filter, search: search || undefined })
  useEffect(() => {
    let current = true
    const load = () =>
      dataApi
        .summary({
          tableId: table.id,
          ...JSON.parse(scope),
          today: localToday(),
          groupBy: by.id,
        })
        .then(
          ({ groups }) =>
            current &&
            setCounts(Object.fromEntries(groups.map(({ key, count }) => [key ?? NO_LANE, count]))),
          () => {},
        )
    const timer = setTimeout(load, round ? WAIT_MS : 0)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [table.id, by.id, scope, round])
  return counts
}

/** Kanban trên điện thoại: mỗi lần xem một cột, bấm để sang cột khác. */
export function Lanes(props: {
  table: Table
  by: Field
  query: RowsQuery
  lane: string
  onLane: (lane: string) => void
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { table, by, query, lane, onLane } = props
  const counts = useCounts(table, by, query)
  const count = (id: string) => (
    <Txt size={14} tone="muted">
      {counts ? formatNumber(counts[id] ?? 0, locale) : ''}
    </Txt>
  )
  const people = Object.keys(counts ?? {}).filter((id) => id !== NO_LANE)
  // Chia theo người thì mở sẵn người đông dòng nhất, vì lúc đầu chưa biết có những ai.
  const picked = useRef(by.type === 'select')
  const [first] = people
  useEffect(() => {
    if (picked.current || !counts) return
    picked.current = true
    if (first) onLane(first)
  }, [counts, first, onLane])
  const items: Pill[] =
    by.type === 'select'
      ? by.choices.map((choice) => ({
          id: choice.id,
          label: choice.name,
          view: () => (
            <>
              <ChoiceChip choice={choice} />
              {count(choice.id)}
            </>
          ),
        }))
      : people.map((id) => ({
          id,
          label: nameOf(id) ?? '…',
          view: () => (
            <>
              <PersonChip id={id} />
              {count(id)}
            </>
          ),
        }))
  const empty: Pill = {
    id: NO_LANE,
    label: t('data.laneEmpty'),
    view: () => (
      <>
        <Txt size={14} weight={600} tone="muted">
          {t('data.laneEmpty')}
        </Txt>
        {count(NO_LANE)}
      </>
    ),
  }
  return <SidePills label={by.name} items={[...items, empty]} selected={lane} onSelect={onLane} />
}
