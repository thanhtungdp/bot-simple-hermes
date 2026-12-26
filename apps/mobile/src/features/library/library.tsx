import {
  ANY,
  LIBRARY_PERIODS,
  LIBRARY_TABS,
  LIBRARY_TYPES,
  type LibraryChoice,
  type LibraryTab,
  libraryFilter,
} from '@simple/chat-core'
import { useDeferredValue, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, OnSelected } from '../../state/theme'
import { Picker } from '../../ui/picker'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { LibraryList } from './library-list'

const useStyles = makeStyles((look) => ({
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 18,
    padding: 3,
    backgroundColor: look.secondary,
  },
  tab: { borderRadius: 15 },
  fit: { flexGrow: 1 },
  inner: { minHeight: 38, borderRadius: 15, paddingHorizontal: 10, justifyContent: 'center' },
  on: { backgroundColor: look.selected },
  word: { textAlign: 'center' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  below: { paddingHorizontal: 12 },
  head: {
    minHeight: 48,
    flexDirection: 'row',
    // Cột hẹp trên máy gập hoặc chữ phóng to thì các nút lọc xuống hàng dưới, tên trang không bị ép dọc.
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    paddingLeft: 16,
    paddingRight: 12,
    paddingBottom: 4,
  },
  title: { flexGrow: 1 },
}))

/** Kho ảnh, file và link, tìm và lọc được. Dùng chung cho một cuộc trò chuyện và cho mọi nơi. */
export function Library(props: {
  /** Trống là mọi cuộc trò chuyện. */
  conversationId?: string
  start?: LibraryTab
  /** Tên trang gốc, nằm cùng hàng với các nút lọc cho đỡ tốn chỗ. */
  title?: string
  /** Người để lọc. Kho chung có quá nhiều người nên tìm bằng tên ở ô tìm. */
  senders?: { value: string; label: string }[]
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { conversationId, start = 'image', title, senders } = props
  const [choice, setChoice] = useState<LibraryChoice>({
    tab: start,
    search: '',
    type: ANY,
    senderId: ANY,
    days: ANY,
  })
  const { tab, search, type, senderId, days } = choice
  const change = (part: Partial<LibraryChoice>) => setChoice((known) => ({ ...known, ...part }))
  const words = useDeferredValue(search)
  const query = useMemo(
    () => ({
      tab,
      conversationId,
      filter: libraryFilter({ tab, search: words, type, senderId, days }),
    }),
    [tab, conversationId, words, type, senderId, days],
  )
  const filters = (
    <View style={[styles.filters, !title && styles.below]}>
      {tab === 'file' && (
        <Picker
          label={t('storage.type')}
          value={type}
          onChange={(next) => change({ type: next })}
          options={[
            { value: ANY, label: t('storage.typeAny'), short: t('storage.type') },
            ...LIBRARY_TYPES.map((group) => ({ value: group, label: t(`fileGroup.${group}`) })),
          ]}
        />
      )}
      {senders && (
        <Picker
          label={t('storage.sender')}
          value={senderId}
          onChange={(next) => change({ senderId: next })}
          options={[
            { value: ANY, label: t('storage.senderAny'), short: t('storage.sender') },
            ...senders,
          ]}
        />
      )}
      <Picker
        label={t('storage.date')}
        value={days}
        onChange={(next) => change({ days: next })}
        options={[
          { value: ANY, label: t('storage.dateAny'), short: t('storage.date') },
          ...LIBRARY_PERIODS.map((count) => ({
            value: String(count),
            label: count === 1 ? t('storage.today') : t('storage.days', { count }),
          })),
        ]}
      />
    </View>
  )
  return (
    <>
      {title && (
        <View style={styles.head}>
          <Txt
            size={26}
            weight={700}
            style={styles.title}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </Txt>
          {filters}
        </View>
      )}
      <View accessibilityRole="tablist" style={styles.tabs}>
        {LIBRARY_TABS.map(({ id, label }) => (
          <View key={id} style={styles.fit}>
            <Press
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === id }}
              onPress={() => change({ tab: id })}
              style={styles.tab}
            >
              <View style={[styles.inner, tab === id && styles.on]}>
                <OnSelected when={tab === id}>
                  <Txt
                    size={14}
                    weight={600}
                    tone={tab === id ? 'accent' : 'muted'}
                    style={styles.word}
                  >
                    {t(label)}
                  </Txt>
                </OnSelected>
              </View>
            </Press>
          </View>
        ))}
      </View>
      <SearchBox
        label={t(LIBRARY_TABS.find(({ id }) => id === tab)?.search ?? 'storage.searchFiles')}
        value={search}
        onChange={(next) => change({ search: next })}
      />
      {!title && filters}
      <LibraryList key={JSON.stringify(query)} query={query} />
    </>
  )
}
