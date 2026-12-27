import { LegendList, type LegendListRef } from '@legendapp/list/react-native'
import type { TableRows } from '@simple/chat-core'
import type { Field, Table } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { useCallback, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Txt } from '../../ui/text'
import { RecordCard } from './record-card'
import { Scrubber, type ScrubberHandle } from './scrubber'

/** Danh sách dài thêm từng đoạn khi cuộn tới gần cuối, nên bảng triệu dòng mở vẫn nhẹ. */
const STEP = 50
/** Tải sẵn chừng này dòng phía dưới, để cuộn đều tay thì không gặp thẻ trống. */
const AHEAD = 100
const BEHIND = 15
/** Vẽ sẵn chừng này điểm ngoài màn hình. */
const DRAWN = 600
/** Từ chừng này dòng trở lên thì có tay cầm kéo nhanh. */
const LONG = 200
const GUESS = 104

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  note: { textAlign: 'center', padding: 32 },
  count: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 8 },
}))

interface Props {
  table: Table
  rows: TableRows
  fields: readonly Field[]
  gallery: boolean
  groupBy: readonly Field[]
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

/** Đoạn của bảng đang nằm trong danh sách. Kéo tay cầm là dựng một đoạn mới quanh chỗ đó. */
interface Span {
  key: number
  base: number
  size: number
  /** Dòng đứng trên cùng lúc vừa dựng. */
  first: number
}

function Cards({
  table,
  rows,
  fields,
  gallery,
  groupBy,
  onOpen,
  count,
}: Props & { count: number }) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const { bottom } = useSafeAreaInsets()
  const list = useRef<LegendListRef>(null)
  const scrubber = useRef<ScrubberHandle>(null)
  const [span, setSpan] = useState<Span>({ key: 0, base: 0, size: STEP, first: 0 })
  const [pulling, setPulling] = useState(false)
  // Bảng vừa ngắn đi thì lùi lại cho còn dòng để xem.
  const base = Math.min(span.base, Math.max(0, count - STEP))
  const length = Math.min(count - base, span.size)
  const data = useMemo(() => Array.from({ length }, (_, index) => base + index), [base, length])
  const { fields: all } = table
  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <RecordCard
        all={all}
        rows={rows}
        index={item}
        fields={fields}
        gallery={gallery}
        groupBy={groupBy}
        onOpen={onOpen}
      />
    ),
    [all, rows, fields, gallery, groupBy, onOpen],
  )
  /** Báo đang xem tới đâu, để tải đúng những khối đó và sẵn một khối phía trước. */
  const watch = (from: number, to: number) => rows.show(Math.max(0, from - BEHIND), to + AHEAD)
  const seen = useRef(0)
  const onScroll = () => {
    const state = list.current?.getState()
    if (!state) return
    const from = base + Math.max(0, state.start)
    watch(from, base + state.end)
    if (from !== seen.current) scrubber.current?.at(from)
    seen.current = from
  }
  const jump = (index: number) => {
    const next = Math.max(0, Math.min(index, count) - STEP)
    setSpan(({ key }) => ({ key: key + 1, base: next, size: STEP * 2, first: index }))
    seen.current = index
    watch(index, index)
  }
  return (
    <View style={styles.fill}>
      <LegendList
        key={span.key}
        ref={list}
        data={data}
        keyExtractor={String}
        renderItem={renderItem}
        extraData={renderItem}
        estimatedItemSize={GUESS}
        recycleItems
        drawDistance={DRAWN}
        {...(span.first > base && { initialScrollIndex: span.first - base })}
        maintainVisibleContentPosition
        onScroll={onScroll}
        scrollEventThrottle={64}
        showsVerticalScrollIndicator={count < LONG}
        onStartReached={() =>
          setSpan((now) => {
            const next = Math.max(0, base - STEP)
            return base > 0 ? { ...now, base: next, size: now.size + base - next } : now
          })
        }
        onEndReached={() =>
          setSpan((now) => (base + now.size < count ? { ...now, size: now.size + STEP } : now))
        }
        onEndReachedThreshold={2}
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
          base > 0 ? null : (
            <Txt size={13} tone="muted" style={styles.count}>
              {t('data.count', { count: formatNumber(count, locale) })}
            </Txt>
          )
        }
      />
      {count >= LONG && (
        <Scrubber ref={scrubber} count={count} bottom={bottom + 16} onJump={jump} />
      )}
    </View>
  )
}
