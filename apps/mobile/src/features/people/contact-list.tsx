import { LegendList } from '@legendapp/list/react-native'
import type { Contact } from '@simple/chat-core'
import { searchKey } from '@simple/i18n'
import { memo, type ReactElement, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'

const ROW = 64
const HEAD = 38
type Line = { type: 'head'; id: string; label: string } | { type: 'row'; id: string; item: Contact }

const useStyles = makeStyles((look) => ({
  fill: { flex: 1 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 6 },
  filter: {
    minHeight: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  chosen: { backgroundColor: look.accent },
  head: { height: HEAD, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 6 },
  row: {
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: look.fieldLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: look.accent, borderColor: look.accent },
}))

export function Face({ item, size }: { item: Contact; size?: number }) {
  return item.kind === 'agent' ? (
    <BotFace color={item.who.color} shape={item.who.shape} avatar={item.who.avatar} size={size} />
  ) : (
    <PersonFace id={item.id} name={item.name} size={size} />
  )
}

const ContactRow = memo(function ContactRow(props: {
  item: Contact
  /** Bỏ trống khi không phải đang chọn nhiều người. */
  on?: boolean | undefined
  disabled: boolean
  onPress: (item: Contact) => void
}) {
  const { item, on } = props
  const look = useLook()
  const styles = useStyles()
  const detail = item.kind === 'agent' ? item.who.role : item.who.title
  return (
    <Press
      disabled={props.disabled}
      accessibilityRole={on === undefined ? 'button' : 'checkbox'}
      accessibilityState={on === undefined ? {} : { checked: on }}
      onPress={() => props.onPress(item)}
      style={styles.row}
    >
      <Face item={item} />
      <View style={styles.fill}>
        <Txt weight={600} numberOfLines={1}>
          {item.name}
        </Txt>
        {Boolean(detail) && (
          <Txt size={14} tone="muted" numberOfLines={1}>
            {detail}
          </Txt>
        )}
      </View>
      {on !== undefined && (
        <View style={[styles.box, on && styles.on]}>
          {on && <Icon name="check" size={15} color={look.onAccent} />}
        </View>
      )}
    </Press>
  )
})

/** Danh sách người và bot có ô tìm, chỉ vẽ những dòng đang thấy nên hàng nghìn người vẫn cuộn nhẹ. */
export function ContactList(props: {
  bots: Contact[]
  persons: Contact[]
  picked?: readonly Contact[]
  busy: boolean
  onPress: (item: Contact) => void
  /** Phần cuộn theo danh sách, nằm trên dòng đầu tiên. */
  lead?: ReactElement | false
  empty: string
  bottom: number
}) {
  const { bots, persons, picked, busy, onPress } = props
  const { t } = useLocale()
  const styles = useStyles()
  const [search, setSearch] = useState('')
  const [only, setOnly] = useState<Contact['kind']>()
  const both = bots.length > 0 && persons.length > 0
  const lines = useMemo(() => {
    const key = searchKey(search.trim())
    const part = (kind: Contact['kind'], label: string, list: Contact[]): Line[] => {
      const found = key ? list.filter((item) => item.key.includes(key)) : list
      if ((only && only !== kind) || found.length === 0) return []
      return [
        { type: 'head', id: kind, label: `${label} (${found.length})` },
        ...found.map((item): Line => ({ type: 'row', id: item.id, item })),
      ]
    }
    return [
      ...part('agent', t('channel.bots'), bots),
      ...part('person', t('channel.people'), persons),
    ]
  }, [bots, persons, search, only, t])
  const chosen = useMemo(() => picked && new Set(picked.map(({ id }) => id)), [picked])
  const filters = [
    { kind: undefined, label: t('channel.everyone') },
    { kind: 'agent', label: t('channel.bots') },
    { kind: 'person', label: t('channel.people') },
  ] as const
  return (
    <View style={styles.fill}>
      <SearchBox label={t('channel.find')} value={search} onChange={setSearch} />
      {both && (
        <View style={styles.filters}>
          {filters.map(({ kind, label }) => (
            <Press
              key={label}
              hitSlop={4}
              accessibilityState={{ selected: only === kind }}
              onPress={() => setOnly(kind)}
              style={[styles.filter, only === kind && styles.chosen]}
            >
              <Txt size={14} weight={600} tone={only === kind ? 'onAccent' : 'ink'}>
                {label}
              </Txt>
            </Press>
          ))}
        </View>
      )}
      <LegendList
        style={styles.fill}
        data={lines}
        extraData={chosen}
        keyExtractor={({ id }) => id}
        getItemType={({ type }) => type}
        getFixedItemSize={({ type }) => (type === 'head' ? HEAD : ROW)}
        recycleItems
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: props.bottom }}
        ListHeaderComponent={!search && props.lead ? props.lead : null}
        ListEmptyComponent={
          <Txt tone="muted" style={{ padding: 24, textAlign: 'center' }}>
            {search ? t('chat.noResult') : props.empty}
          </Txt>
        }
        renderItem={({ item: line }) =>
          line.type === 'head' ? (
            <View style={styles.head}>
              <Txt size={13} weight={700} tone="muted" accessibilityRole="header">
                {line.label}
              </Txt>
            </View>
          ) : (
            <ContactRow
              item={line.item}
              on={chosen?.has(line.id)}
              disabled={busy}
              onPress={onPress}
            />
          )
        }
      />
    </View>
  )
}
