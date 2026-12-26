import { dataApi, localToday, type TableRows } from '@simple/chat-core'
import type { Field, TableRecord } from '@simple/contracts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { ChoiceChip } from '../choice-chip'
import { groupFields } from '../panels/field-types'
import { PersonChip } from '../person-chip'
import { useNameOf } from '../use-data'
import { useTableChanges } from '../use-rows'
import { KanbanLane, type LaneInfo, type Move } from './kanban-lane'
import type { ViewProps } from './view-props'

/** Máy chủ trả lời xong mà danh sách dài chưa tải tới thẻ vừa chuyển thì cũng thôi giữ. */
const SETTLE_MS = 3_000

/** Những người đang có dòng, đông dòng nhất trước. */
function usePeople({ table, query }: ViewProps, by: Field): string[] | undefined {
  const [people, setPeople] = useState<string[]>()
  const [round, setRound] = useState(0)
  const { filter, search } = query
  useTableChanges(table.id, () => setRound((now) => now + 1))
  useEffect(() => {
    if (by.type !== 'person') return
    let current = true
    const scope = { tableId: table.id, filter, search: search || undefined, today: localToday() }
    const load = () =>
      dataApi.summary({ ...scope, groupBy: by.id }).then(
        ({ groups }) => {
          if (current) setPeople(groups.flatMap(({ key }) => key ?? []))
        },
        () => {},
      )
    // Nhiều người sửa cùng lúc thì gom lại một lần hỏi.
    const timer = setTimeout(load, round ? 600 : 0)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [table.id, by.id, by.type, filter, search, round])
  return people
}

function useLanes(props: ViewProps, by: Field): LaneInfo[] {
  const { t } = useLocale()
  const nameOf = useNameOf()
  const people = usePeople(props, by)
  return useMemo(() => {
    const empty: LaneInfo = {
      value: null,
      name: t('data.laneEmpty'),
      head: <span className="truncate font-semibold text-muted">{t('data.laneEmpty')}</span>,
    }
    if (by.type === 'select') {
      const lanes = by.choices.map((choice) => ({
        value: choice.id,
        name: choice.name,
        head: <ChoiceChip choice={choice} />,
      }))
      return [...lanes, empty]
    }
    if (!people) return []
    const lanes = people.map((id) => ({
      value: id,
      name: nameOf(id) ?? '…',
      head: <PersonChip id={id} />,
    }))
    return [...lanes, empty]
  }, [by, people, nameOf, t])
}

/** Kéo thẻ sang cột khác là đổi lựa chọn của dòng đó. */
export function Kanban(props: ViewProps) {
  const { table, config, rows } = props
  const groups = groupFields('kanban', table.fields)
  const by = groups.find(({ id }) => id === config.by) ?? groups[0]
  if (!by) return <NoGroup />
  return <Board key={by.id} {...props} rows={rows} by={by} />
}

function NoGroup() {
  const { t } = useLocale()
  return <p className="px-5 py-10 text-center text-muted">{t('data.needs.kanban')}</p>
}

function Board(props: ViewProps & { by: Field }) {
  const { rows, by } = props
  const lanes = useLanes(props, by)
  const [moves, setMoves] = useState<Move[]>([])
  const loaded = useRef(new Map<string, TableRows>())
  const forget = useCallback(
    (done: (move: Move) => boolean) =>
      setMoves((now) => (now.some(done) ? now.filter((move) => !done(move)) : now)),
    [],
  )
  const onRows = useCallback(
    (key: string, lane: TableRows) => {
      loaded.current.set(key, lane)
      const has = (at: string, { id }: TableRecord) => loaded.current.get(at)?.find(id)
      forget(({ record, from, to }) => Boolean(has(to, record)) && !has(from, record))
    },
    [forget],
  )
  const onMove = async (move: Move) => {
    const value = move.to || null
    const { record } = move
    const next = { ...record, fields: { ...record.fields, [by.id]: value } }
    setMoves((now) => [
      ...now.filter((item) => item.record.id !== record.id),
      { ...move, record: next },
    ])
    const same = (item: Move) => item.record === next
    if (!(await rows.edit(record, { [by.id]: value }))) return forget(same)
    for (const key of [move.from, move.to]) loaded.current.get(key)?.refresh()
    setTimeout(() => forget(same), SETTLE_MS)
  }
  return (
    <div className="flex min-h-0 flex-1 snap-x scroll-px-5 gap-3 overflow-x-auto border-t border-line px-5 pt-3 pb-4 max-sm:snap-mandatory">
      {lanes.map((lane) => (
        <KanbanLane
          key={lane.value ?? 'empty'}
          {...props}
          by={by.id}
          lane={lane}
          moves={moves}
          onMove={(move) => void onMove(move)}
          onRows={onRows}
        />
      ))}
    </div>
  )
}
