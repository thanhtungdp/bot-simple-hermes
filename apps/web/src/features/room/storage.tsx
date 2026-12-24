import type { Conversation, SharedFilter } from '@simple/contracts'
import { FILE_GROUPS, type FileGroup } from '@simple/contracts/file-groups'
import { dayLabel } from '@simple/i18n'
import { cx, Icon, Select } from '@simple/ui-web'
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { FileList, ImageGrid, LinkList } from './shared-items'
import { Pages, useSharedFiles, useSharedLinks } from './shared-pages'
import type { StorageTab } from './shared-sections'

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
  const days = new Map<string, T[]>()
  for (const item of props.items) {
    const day = dayLabel(item.createdAt, locale)
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([day, items]) => (
    <section key={day} className="mb-4">
      <h3 className="mb-1.5 text-[13px] font-semibold text-muted">{day}</h3>
      {props.children(items)}
    </section>
  ))
}

interface ListProps {
  conversationId: string
  filter: SharedFilter
  empty: string
}

function AllImages({ conversationId, filter, empty }: ListProps) {
  return (
    <Pages source={useSharedFiles(conversationId, 'image', PAGE, filter)} empty={empty}>
      {(items) => <ByDay items={items}>{(day) => <ImageGrid items={day} />}</ByDay>}
    </Pages>
  )
}

function AllFiles({ conversationId, filter, empty }: ListProps) {
  return (
    <Pages source={useSharedFiles(conversationId, 'file', PAGE, filter)} empty={empty}>
      {(items) => (
        <ByDay items={items}>
          {(day) => <FileList items={day} conversationId={conversationId} />}
        </ByDay>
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

const LISTS = { image: AllImages, file: AllFiles, link: AllLinks }

/** Kho lưu trữ: mọi ảnh, file và link của cuộc trò chuyện, tìm và lọc được. */
export function Storage({
  conversation,
  startTab,
}: {
  conversation: Conversation
  startTab: StorageTab
}) {
  const { t } = useLocale()
  const [tab, setTab] = useState(startTab)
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
  const filtered = Object.keys(filter).length > 0
  const List = LISTS[tab]
  const empty = { image: 'room.noImages', file: 'room.noFiles', link: 'room.noLinks' } as const
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 border-b border-line px-4">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={cx(
              'min-h-11 flex-1 border-b-2 font-semibold',
              tab === id ? 'border-accent text-accent' : 'border-transparent text-muted',
            )}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 flex-col gap-2 px-4 py-3">
        <label className="flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-muted">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t(tab === 'link' ? 'storage.searchLinks' : 'storage.searchFiles')}
            aria-label={t(tab === 'link' ? 'storage.searchLinks' : 'storage.searchFiles')}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
          />
        </label>
        <div className="flex gap-1.5 *:min-w-0 *:flex-auto">
          {tab === 'file' && (
            <Select
              compact
              label={t('storage.type')}
              value={type}
              onChange={setType}
              options={[
                { value: ANY, label: t('storage.type') },
                ...TYPES.map((group) => ({ value: group, label: t(`fileGroup.${group}`) })),
              ]}
            />
          )}
          <Select
            compact
            label={t('storage.sender')}
            value={senderId}
            onChange={setSenderId}
            options={[{ value: ANY, label: t('storage.sender') }, ...senders]}
          />
          <Select
            compact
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
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <List
          conversationId={conversation.id}
          filter={filter}
          empty={t(filtered ? 'storage.noMatch' : empty[tab])}
        />
      </div>
    </div>
  )
}
