import { describeError, tableLook } from '@simple/chat-core'
import type { Base, TableSummary } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { searchKey } from '@simple/i18n'
import { memo, useEffect, useState } from 'react'
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { useGo, useOpenTable } from '../../lib/go'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { LookIcon } from './chips'
import { SensitivityMark } from './sensitivity-mark'
import { useData, useDataStore } from './use-data'

const useStyles = makeStyles((look) => ({
  pane: { flex: 1, backgroundColor: look.pane },
  title: { paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' },
  base: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  grow: { flex: 1 },
  row: { marginHorizontal: 8, borderRadius: 14 },
  inner: {
    minHeight: 54,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
  },
  open: { backgroundColor: look.selected },
  note: { textAlign: 'center', padding: 32 },
}))

/** Các bộ đang gập, giữ nguyên khi chuyển mục. */
const useFolded = create<{ ids: string[] }>(() => ({ ids: [] }))
const toggleFolded = (id: string) =>
  useFolded.setState(({ ids }) => ({
    ids: ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
  }))

const TableRow = memo(function TableRow({ table, open }: { table: TableSummary; open: boolean }) {
  const { locale } = useLocale()
  const go = useGo()
  const styles = useStyles()
  return (
    <Press onPress={() => go.table(table.id)} style={styles.row}>
      <View style={[styles.inner, open && styles.open]}>
        <OnSelected when={open}>
          <LookIcon look={tableLook(table)} />
          <Txt numberOfLines={1} style={styles.grow}>
            {table.name}
          </Txt>
          <SensitivityMark item={table} />
          <Txt size={14} tone="muted">
            {formatNumber(table.count, locale)}
          </Txt>
        </OnSelected>
      </View>
    </Press>
  )
})

function BaseSection({ base, wanted }: { base: Base; wanted: string }) {
  const styles = useStyles()
  const { muted } = useLook()
  const openId = useOpenTable()
  const { wide } = usePanes()
  const folded = useFolded(({ ids }) => ids.includes(base.id)) && !wanted
  // Tìm đúng tên bộ thì hiện cả bộ, không thì chỉ hiện các bảng khớp tên.
  const whole = searchKey(base.name).includes(wanted)
  const tables = base.tables.filter(({ name }) => whole || searchKey(name).includes(wanted))
  if (wanted && !whole && tables.length === 0) return null
  return (
    <View>
      <Press
        accessibilityState={{ expanded: !folded }}
        onPress={() => toggleFolded(base.id)}
        style={styles.base}
      >
        <Txt size={15} weight={700} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {base.name}
        </Txt>
        <Icon name={folded ? 'next' : 'chevronDown'} size={14} color={muted} />
      </Press>
      {!folded &&
        tables.map((table) => (
          <TableRow key={table.id} table={table} open={wide && table.id === openId} />
        ))}
    </View>
  )
}

/** Mục Dữ liệu: các bộ dữ liệu và bảng mà mình xem được. */
export function DataPane() {
  const { t } = useLocale()
  const engine = useEngine()
  const store = useDataStore()
  const styles = useStyles()
  const { accent } = useLook()
  const { top, bottom, left } = useSafeAreaInsets()
  const bases = useData((state) => state.bases)
  const error = useData((state) => state.error)
  const [search, setSearch] = useState('')
  const [pulling, setPulling] = useState(false)
  useEffect(() => {
    void store.refreshBases()
    return engine.onData((event) => {
      if (event.type === 'tables' || event.type === 'resync') void store.refreshBases()
    })
  }, [store, engine])
  const pull = async () => {
    setPulling(true)
    await store.refreshBases()
    setPulling(false)
  }
  const wanted = searchKey(search.trim())
  return (
    <View style={[styles.pane, { paddingTop: top + 6, paddingLeft: left }]}>
      <View style={styles.title}>
        <Txt size={26} weight={700} accessibilityRole="header">
          {t('nav.data')}
        </Txt>
      </View>
      <SearchBox label={t('data.findTable')} value={search} onChange={setSearch} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: bottom + 12 }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={accent} />}
      >
        {!bases && !error && <ActivityIndicator color={accent} style={styles.note} />}
        {!bases && Boolean(error) && (
          <Txt tone="danger" style={styles.note}>
            {describeError(t, error)}
          </Txt>
        )}
        {bases?.length === 0 && (
          <Txt tone="muted" style={styles.note}>
            {t('data.noneYet')}
          </Txt>
        )}
        {bases?.map((base) => (
          <BaseSection key={base.id} base={base} wanted={wanted} />
        ))}
      </ScrollView>
    </View>
  )
}
