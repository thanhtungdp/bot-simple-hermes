import {
  ANY,
  LIBRARY_PERIODS,
  LIBRARY_TABS,
  LIBRARY_TYPES,
  type LibraryChoice,
  type LibraryMemory,
  libraryFilter,
} from '@simple/chat-core'
import { cx, Icon, Select } from '@simple/ui-web'
import { useDeferredValue, useMemo, useState } from 'react'
import { useLocale } from '../../app/locale'
import { LibraryList } from './library-list'

/** Kho ảnh, file và link, tìm và lọc được. Dùng chung cho một cuộc trò chuyện và cho mọi nơi. */
export function Library(props: {
  /** Trống là mọi cuộc trò chuyện. */
  conversationId?: string
  memory: LibraryMemory
  /** Người để lọc. Kho chung có quá nhiều người nên tìm bằng tên ở ô tìm. */
  senders?: { value: string; label: string }[]
}) {
  const { t } = useLocale()
  const { conversationId, memory, senders } = props
  const [choice, setChoice] = useState(memory.choice)
  const { tab, search, type, senderId, days } = choice
  const change = (part: Partial<LibraryChoice>) => {
    memory.choice = { ...choice, ...part }
    memory.scroll = 0
    setChoice(memory.choice)
  }
  const words = useDeferredValue(search)
  const query = useMemo(
    () => ({
      tab,
      conversationId,
      filter: libraryFilter({ tab, search: words, type, senderId, days }),
    }),
    [tab, conversationId, words, type, senderId, days],
  )
  const placeholder = t(LIBRARY_TABS.find(({ id }) => id === tab)?.search ?? 'storage.searchFiles')
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" className="flex shrink-0 border-b border-line px-4">
        {LIBRARY_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => change({ tab: id })}
            className={cx(
              'min-h-11 flex-1 border-b-2 font-semibold',
              tab === id ? 'border-accent text-accent' : 'border-transparent text-muted',
            )}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 px-4 py-3">
        <label
          className={cx(
            'flex h-11 min-w-0 items-center gap-2 rounded-full bg-secondary px-4 text-muted',
            conversationId ? 'w-full' : 'w-full sm:w-auto sm:flex-1',
          )}
        >
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            maxLength={100}
            onChange={(event) => change({ search: event.target.value })}
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
          />
        </label>
        <div className="flex max-w-full gap-1.5 *:min-w-0 *:flex-auto">
          {tab === 'file' && (
            <Select
              compact
              label={t('storage.type')}
              value={type}
              onChange={(next) => change({ type: next })}
              options={[
                { value: ANY, label: t('storage.type') },
                ...LIBRARY_TYPES.map((group) => ({ value: group, label: t(`fileGroup.${group}`) })),
              ]}
            />
          )}
          {senders && (
            <Select
              compact
              label={t('storage.sender')}
              value={senderId}
              onChange={(next) => change({ senderId: next })}
              options={[{ value: ANY, label: t('storage.sender') }, ...senders]}
            />
          )}
          <Select
            compact
            label={t('storage.date')}
            value={days}
            onChange={(next) => change({ days: next })}
            options={[
              { value: ANY, label: t('storage.date') },
              ...LIBRARY_PERIODS.map((count) => ({
                value: String(count),
                label: count === 1 ? t('storage.today') : t('storage.days', { count }),
              })),
            ]}
          />
        </div>
      </div>
      <LibraryList key={JSON.stringify(query)} query={query} memory={memory} />
    </div>
  )
}
