import {
  describeError,
  groupFields,
  isComplete,
  localToday,
  type RowsQuery,
} from '@simple/chat-core'
import type { CellInput, Table, View as TableViewInfo, ViewConfig } from '@simple/contracts'
import { useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useGo } from '../../lib/go'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Capsule } from '../../ui/float'
import { Screen } from '../../ui/screen'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { FilterButton } from './filter-sheet'
import { inLane, Lanes } from './lanes'
import { inMonth, MonthBar } from './month-bar'
import { RecordList } from './record-list'
import { useData, useDataStore, useLastView, useOpenRows, useTable, useWarmLinks } from './use-data'
import { ViewPills } from './view-pills'

const TYPING_MS = 250

const useStyles = makeStyles(() => ({
  note: { textAlign: 'center', padding: 32 },
  tools: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  search: { flex: 1 },
}))

/** Chữ đã ngừng gõ một nhịp. */
function useSlow(text: string, tableId: string) {
  const store = useDataStore()
  const [slow, setSlow] = useState(text)
  useEffect(() => {
    // Bảng đang giữ trọn trên máy thì tìm ngay theo từng chữ gõ.
    const wait = store.wholes.of(tableId)?.isReady ? 0 : TYPING_MS
    const timer = setTimeout(() => setSlow(text.trim()), wait)
    return () => clearTimeout(timer)
  }, [text, store, tableId])
  return slow
}

export function TableScreen() {
  const { t } = useLocale()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { wide } = usePanes()
  const styles = useStyles()
  const { accent } = useLook()
  const table = useTable(id)
  const error = useData((state) => state.error)
  if (table) return <Opened key={id} table={table} />
  return (
    <Screen fill root={wide} title="">
      {table === undefined && !error ? (
        <ActivityIndicator color={accent} style={styles.note} />
      ) : (
        <Txt tone="muted" style={styles.note}>
          {table === null ? t('data.tableGone') : describeError(t, error)}
        </Txt>
      )}
    </Screen>
  )
}

/** Chọn cách xem. Cách xem vừa bị xóa thì về cái đầu tiên. */
function Opened({ table }: { table: Table }) {
  const { t } = useLocale()
  const styles = useStyles()
  const viewId = useLastView((views) => views[table.id])
  const [typed, setTyped] = useState('')
  const view = table.views.find(({ id }) => id === viewId) ?? table.views[0]
  if (!view) {
    return (
      <Screen fill title={table.name}>
        <Txt tone="muted" style={styles.note}>
          {t('data.tableGone')}
        </Txt>
      </Screen>
    )
  }
  return (
    <Shown
      key={view.id}
      table={table}
      view={view}
      typed={typed}
      onType={setTyped}
      onView={(id) => useLastView.setState({ [table.id]: id })}
    />
  )
}

function useGroup(table: Table, { type, config }: TableViewInfo) {
  const groups = groupFields(type, table.fields)
  return groups.find(({ id }) => id === config.by) ?? groups[0]
}

function Shown(props: {
  table: Table
  view: TableViewInfo
  typed: string
  onType: (text: string) => void
  onView: (id: string) => void
}) {
  const { t } = useLocale()
  const go = useGo()
  const { wide } = usePanes()
  const styles = useStyles()
  const { table, view, typed, onType, onView } = props
  /** Lọc trên điện thoại chỉ đổi ở máy này, không đổi cách xem chung của mọi người. */
  const [own, setOwn] = useState<Pick<ViewConfig, 'filter' | 'sorts'>>()
  const { filter, sorts } = own ?? view.config
  const search = useSlow(typed, table.id)
  const by = useGroup(table, view)
  const [lane, setLane] = useState(by?.type === 'select' ? (by.choices[0]?.id ?? '') : '')
  const [month, setMonth] = useState(localToday().slice(0, 7))
  const lanes = view.type === 'kanban' ? by : undefined
  const calendar = view.type === 'calendar' ? by : undefined

  const query = useMemo<RowsQuery>(() => {
    const alive = ({ field }: { field: string }) => table.fields.some(({ id }) => id === field)
    return {
      filter: {
        ...filter,
        conditions: filter.conditions.filter((item) => alive(item) && isComplete(item)),
      },
      sorts: calendar ? [{ field: calendar.id, desc: false }] : sorts.filter(alive),
      search,
      measures: [],
      ...(lanes && { also: inLane(lanes.id, lane) }),
      ...(calendar && { also: inMonth(calendar.id, month) }),
    }
  }, [table.fields, filter, sorts, search, lanes, lane, calendar, month])
  const rows = useOpenRows(table, query)
  useWarmLinks(table)
  const fields = useMemo(
    () =>
      table.fields
        .slice(1)
        .filter(({ id }) => id !== lanes?.id && id !== calendar?.id)
        .filter(({ id }) => !view.config.hidden.includes(id)),
    [table.fields, view.config.hidden, lanes, calendar],
  )
  const { record: openRecord } = go
  // biome-ignore lint/correctness/useExhaustiveDependencies: giữ nguyên hàm để các thẻ không vẽ lại
  const open = useCallback((id: string) => openRecord({ tableId: table.id, id }), [table.id])

  const add = () => {
    const preset: Record<string, CellInput> = {}
    if (lanes && lane) preset[lanes.id] = lane
    const today = localToday()
    if (calendar) preset[calendar.id] = today.startsWith(month) ? today : `${month}-01`
    go.newRecord(table.id, preset)
  }
  return (
    <Screen
      fill
      root={wide}
      title={table.name}
      aside={
        table.level === 'edit' && (
          <Capsule>
            <IconButton icon="plus" label={t('data.addRow')} onPress={add} />
          </Capsule>
        )
      }
    >
      {table.views.length > 1 && (
        <ViewPills views={table.views} selected={view.id} onSelect={onView} />
      )}
      <View style={styles.tools}>
        <View style={styles.search}>
          <SearchBox label={t('data.search')} value={typed} onChange={onType} />
        </View>
        <FilterButton
          table={table}
          filter={filter}
          sorts={sorts}
          sortable={!calendar}
          changed={own !== undefined}
          onChange={(part) => setOwn({ filter, sorts, ...part })}
          onReset={() => setOwn(undefined)}
        />
      </View>
      {lanes && <Lanes table={table} by={lanes} query={query} lane={lane} onLane={setLane} />}
      {calendar && <MonthBar month={month} onMonth={setMonth} />}
      <RecordList
        table={table}
        rows={rows}
        fields={fields}
        gallery={view.type === 'gallery'}
        dayBy={calendar?.id}
        narrowed={search !== '' || query.filter.conditions.length > 0 || Boolean(query.also)}
        onOpen={open}
      />
    </Screen>
  )
}
