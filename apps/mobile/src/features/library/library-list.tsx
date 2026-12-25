import { LegendList } from '@legendapp/list/react-native'
import {
  describeError,
  isFile,
  LIBRARY_TABS,
  type LibraryQuery,
  type LibraryRow,
  lacksLibrary,
  libraryRows,
} from '@simple/chat-core'
import { dayLabel } from '@simple/i18n'
import { useCallback, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Txt } from '../../ui/text'
import { FileRow, ImageCell, LinkRow } from './library-items'
import { useLibrary } from './use-library'

const GAP = 6
const EDGE = 12
/** Ô ảnh nhỏ nhất. Màn hình rộng hơn thì thêm cột. */
const CELL = 112
const HEIGHTS = { day: 38, file: 66, link: 68 }

const useStyles = makeStyles(() => ({
  box: { flex: 1 },
  images: { flexDirection: 'row', gap: GAP, paddingBottom: GAP, paddingHorizontal: EDGE },
  line: { paddingHorizontal: EDGE },
  day: { paddingTop: 14, paddingBottom: 6, paddingHorizontal: EDGE },
  note: { textAlign: 'center', padding: 32 },
}))

/** Các hàng của kho. Chỉ vẽ phần đang thấy, tải thêm khi cuộn tới gần cuối. */
export function LibraryList({ query }: { query: LibraryQuery }) {
  const { t, locale } = useLocale()
  const { accent } = useLook()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const { tab, conversationId, filter = {} } = query
  const { items, error, more } = useLibrary(query)
  const [width, setWidth] = useState(0)
  const inside = width - EDGE * 2
  const columns = Math.max(3, Math.floor((inside + GAP) / (CELL + GAP)))
  const size = (inside - GAP * (columns - 1)) / columns
  const rows = useMemo(
    () => libraryRows(items ?? [], { tab, columns, dayOf: (iso) => dayLabel(iso, locale) }),
    [items, tab, columns, locale],
  )
  // Các hàng không vẽ lại mỗi khi tải thêm, nên lấy danh sách đúng lúc bấm.
  const latest = useRef(items)
  latest.current = items
  const among = useCallback(() => latest.current?.filter(isFile) ?? [], [])
  const all = !conversationId
  const heightOf = (row: LibraryRow) => (row.type === 'images' ? size + GAP : HEIGHTS[row.type])
  const renderItem = useCallback(
    ({ item: row }: { item: LibraryRow }) => {
      if (row.type === 'day') {
        return (
          <Txt size={13} weight={600} tone="muted" style={styles.day}>
            {row.day}
          </Txt>
        )
      }
      if (row.type !== 'images') {
        return (
          <View style={styles.line}>
            {row.type === 'file' ? (
              <FileRow item={row.item} among={among} all={all} />
            ) : (
              <LinkRow item={row.item} all={all} />
            )}
          </View>
        )
      }
      return (
        <View style={styles.images}>
          {row.items.map((item) => (
            <ImageCell key={item.file.id} item={item} size={size} among={among} />
          ))}
        </View>
      )
    },
    [size, all, among, styles],
  )
  const { empty } = LIBRARY_TABS.find(({ id }) => id === tab) ?? LIBRARY_TABS[0]
  const note = error
    ? all && lacksLibrary(error)
      ? t('storage.oldServer')
      : describeError(t, error)
    : t(Object.keys(filter).length > 0 ? 'storage.noMatch' : empty)
  return (
    <View
      style={styles.box}
      onLayout={({ nativeEvent }) => {
        // Bị che đi thì báo bề rộng 0. Giữ số cũ để quay lại vẫn đúng chỗ đang cuộn.
        if (nativeEvent.layout.width > 0) setWidth(nativeEvent.layout.width)
      }}
    >
      {!items && !error ? (
        <ActivityIndicator color={accent} style={styles.note} />
      ) : !items?.length ? (
        <Txt tone={error ? 'danger' : 'muted'} style={styles.note}>
          {note}
        </Txt>
      ) : (
        width > 0 && (
          <LegendList
            data={rows}
            keyExtractor={(row) => row.key}
            getItemType={(row) => row.type}
            getFixedItemSize={(row) => (row.type === 'images' ? size + GAP : undefined)}
            estimatedItemSize={heightOf(rows[1] ?? { type: 'day', key: '', day: '' })}
            renderItem={renderItem}
            extraData={size}
            recycleItems
            drawDistance={500}
            onEndReached={() => void more()}
            onEndReachedThreshold={1.5}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: bottom + 12 }}
          />
        )
      )}
    </View>
  )
}
