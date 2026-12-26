import { LegendList, type LegendListRef } from '@legendapp/list/react-native'
import type { TableRows } from '@simple/chat-core'
import type { Field, Table } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { useCallback, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, RefreshControl } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Txt } from '../../ui/text'
import { RecordCard } from './record-card'

/** Danh sách dài thêm từng đoạn khi cuộn tới gần cuối, nên bảng triệu dòng mở vẫn nhẹ. */
const STEP = 50
const AHEAD = 15
const GUESS = 104

const useStyles = makeStyles(() => ({
  note: { textAlign: 'center', padding: 32 },
  count: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 8 },
}))

interface Props {
  table: Table
  rows: TableRows
  fields: readonly Field[]
  gallery: boolean
  dayBy: string | undefined
  /** Đang tìm hoặc lọc, để lời báo trống nói cho đúng. */
  narrowed: boolean
  onOpen: (id: string) => void
}

export function RecordList(props: Props) {
  const { t } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const { rows, narrowed } = props
  const count = useStore(rows.store, (state) => state.count)
  const failed = useStore(rows.store, (state) => state.failed)
  const round = useStore(rows.store, (state) => state.round)
  if (count === null) {
    if (!failed) return <ActivityIndicator color={accent} style={styles.note} />
    return (
      <Button variant="quiet" onPress={() => rows.refresh()}>
        {t('common.retry')}
      </Button>
    )
  }
  if (count === 0) {
    return (
      <Txt tone="muted" style={styles.note}>
        {t(narrowed ? 'data.pickNone' : 'data.noRows')}
      </Txt>
    )
  }
  // Đổi bộ lọc thì thứ tự cũ không còn đúng, nên về lại đầu danh sách.
  return <Cards key={round} {...props} count={count} />
}

function Cards({ table, rows, fields, gallery, dayBy, onOpen, count }: Props & { count: number }) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const { bottom } = useSafeAreaInsets()
  const list = useRef<LegendListRef>(null)
  const [size, setSize] = useState(STEP)
  const [pulling, setPulling] = useState(false)
  const length = Math.min(count, size)
  const data = useMemo(() => Array.from({ length }, (_, index) => index), [length])
  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <RecordCard
        table={table}
        rows={rows}
        index={item}
        fields={fields}
        gallery={gallery}
        dayBy={dayBy}
        onOpen={onOpen}
      />
    ),
    [table, rows, fields, gallery, dayBy, onOpen],
  )
  /** Báo đang xem tới đâu, để chỉ tải những khối đó. */
  const onScroll = () => {
    const state = list.current?.getState()
    if (state) rows.show(Math.max(0, state.start), state.end + AHEAD)
  }
  return (
    <LegendList
      ref={list}
      data={data}
      keyExtractor={String}
      renderItem={renderItem}
      extraData={renderItem}
      estimatedItemSize={GUESS}
      recycleItems
      drawDistance={400}
      onScroll={onScroll}
      scrollEventThrottle={64}
      onEndReached={() => setSize((now) => (now < count ? now + STEP : now))}
      onEndReachedThreshold={1.5}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: bottom + 16 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={accent}
          onRefresh={() => {
            setPulling(true)
            rows.refresh()
            setTimeout(() => setPulling(false), 700)
          }}
        />
      }
      ListHeaderComponent={
        <Txt size={13} tone="muted" style={styles.count}>
          {t('data.count', { count: formatNumber(count, locale) })}
        </Txt>
      }
    />
  )
}
