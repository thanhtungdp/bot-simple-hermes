import type { Conversation, SharedFilter } from '@simple/contracts'
import { FILE_GROUPS, type FileGroup } from '@simple/contracts/file-groups'
import { dayLabel } from '@simple/i18n'
import { useLocalSearchParams } from 'expo-router'
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, OnSelected } from '../../state/theme'
import { Field } from '../../ui/field'
import { Picker } from '../../ui/picker'
import { Press } from '../../ui/press'
import { Screen } from '../../ui/screen'
import { Txt } from '../../ui/text'
import { FileList, ImageGrid, LinkList, Pages } from './shared-items'
import type { StorageTab } from './shared-sections'
import { useSharedFiles, useSharedLinks } from './use-pages'

const PAGE = 24
const ANY = 'any'
const PERIODS = [1, 7, 30, 90] as const
const TABS = [
  ['image', 'storage.media'],
  ['file', 'room.files'],
  ['link', 'room.links'],
] as const
/** Ảnh và video đã có mục riêng. */
const TYPES = (Object.keys(FILE_GROUPS) as FileGroup[]).filter(
  (group) => group !== 'image' && group !== 'video',
)

const useStyles = makeStyles((look) => ({
  tabs: { flexDirection: 'row', borderRadius: 16, padding: 4, backgroundColor: look.surface },
  tab: {
    flex: 1,
    minHeight: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: look.selected },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { gap: 6, marginBottom: 14 },
  body: { borderRadius: 22, padding: 14, gap: 4, backgroundColor: look.surface },
}))

/** Từ 0 giờ của ngày cách đây `days - 1` hôm, để "hôm nay" là đúng ngày hôm nay. */
function startOf(days: number): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - days + 1)
  return date.toISOString()
}

/** Mọi người và mọi bot có mặt trong cuộc trò chuyện. */
function useSenders({ id, peer, agents }: Conversation) {
  const me = useMe()
  const members = useChat((state) => state.members[id])
  const people = members ?? (peer ? [me, peer] : [me])
  return [...agents, ...people].map(({ id: value, name: label }) => ({ value, label }))
}

function ByDay<T extends { createdAt: string }>(props: {
  items: T[]
  children: (items: T[]) => ReactNode
}) {
  const { locale } = useLocale()
  const styles = useStyles()
  const days = new Map<string, T[]>()
  for (const item of props.items) {
    const day = dayLabel(item.createdAt, locale)
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([day, items]) => (
    <View key={day} style={styles.day}>
      <Txt size={13} weight={600} tone="muted">
        {day}
      </Txt>
      {props.children(items)}
    </View>
  ))
}

interface ListProps {
  conversationId: string
  filter: SharedFilter
  empty: string
}

function AllFiles({ conversationId, filter, empty, kind }: ListProps & { kind: 'image' | 'file' }) {
  const List = kind === 'image' ? ImageGrid : FileList
  return (
    <Pages source={useSharedFiles(conversationId, kind, PAGE, filter)} empty={empty}>
      {(items) => (
        <ByDay items={items}>{(day) => <List items={day} conversationId={conversationId} />}</ByDay>
      )}
    </Pages>
  )
}

function AllLinks({ conversationId, filter, empty }: ListProps) {
  return (
    <Pages source={useSharedLinks(conversationId, PAGE, filter)} empty={empty}>
      {(items) => (
        <ByDay items={items}>
          {(day) => <LinkList items={day} conversationId={conversationId} />}
        </ByDay>
      )}
    </Pages>
  )
}

function Storage({ conversation, start }: { conversation: Conversation; start: StorageTab }) {
  const { t } = useLocale()
  const styles = useStyles()
  const [tab, setTab] = useState(start)
  const [search, setSearch] = useState('')
  const [type, setType] = useState<FileGroup | typeof ANY>(ANY)
  const [senderId, setSenderId] = useState(ANY)
  const [days, setDays] = useState(ANY)
  const senders = useSenders(conversation)
  const words = useDeferredValue(search.trim())
  const filter = useMemo<SharedFilter>(
    () => ({
      ...(words && { search: words }),
      ...(tab === 'file' && type !== ANY && { type }),
      ...(senderId !== ANY && { senderId }),
      ...(days !== ANY && { since: startOf(Number(days)) }),
    }),
    [words, tab, type, senderId, days],
  )
  const none = { image: 'room.noImages', file: 'room.noFiles', link: 'room.noLinks' } as const
  const list = {
    filter,
    conversationId: conversation.id,
    empty: t(Object.keys(filter).length > 0 ? 'storage.noMatch' : none[tab]),
  }
  return (
    <>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map(([id, label]) => (
          <Press
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === id }}
            onPress={() => setTab(id)}
            style={[styles.tab, tab === id && styles.on]}
          >
            <OnSelected when={tab === id}>
              <Txt size={14} weight={600} tone={tab === id ? 'accent' : 'muted'}>
                {t(label)}
              </Txt>
            </OnSelected>
          </Press>
        ))}
      </View>
      <Field
        label={t(tab === 'link' ? 'storage.searchLinks' : 'storage.searchFiles')}
        maxLength={100}
        value={search}
        onChangeText={setSearch}
      />
      <View style={styles.filters}>
        {tab === 'file' && (
          <Picker
            label={t('storage.type')}
            value={type}
            onChange={setType}
            options={[
              { value: ANY, label: t('storage.type') },
              ...TYPES.map((group) => ({ value: group, label: t(`fileGroup.${group}`) })),
            ]}
          />
        )}
        <Picker
          label={t('storage.sender')}
          value={senderId}
          onChange={setSenderId}
          options={[{ value: ANY, label: t('storage.sender') }, ...senders]}
        />
        <Picker
          label={t('storage.date')}
          value={days}
          onChange={setDays}
          options={[
            { value: ANY, label: t('storage.date') },
            ...PERIODS.map((count) => ({
              value: String(count),
              label: count === 1 ? t('storage.today') : t('storage.days', { count }),
            })),
          ]}
        />
      </View>
      <View style={styles.body}>
        {tab === 'link' ? <AllLinks {...list} /> : <AllFiles key={tab} kind={tab} {...list} />}
      </View>
    </>
  )
}

/** Kho lưu trữ: mọi ảnh, file và link của cuộc trò chuyện, tìm và lọc được. */
export function StorageScreen() {
  const { t } = useLocale()
  const { id, tab = 'image' } = useLocalSearchParams<{ id: string; tab?: StorageTab }>()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  return (
    <Screen title={t('storage.title')}>
      {conversation && <Storage conversation={conversation} start={tab} />}
    </Screen>
  )
}
