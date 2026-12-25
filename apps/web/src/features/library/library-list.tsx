import {
  describeError,
  isFile,
  LIBRARY_TABS,
  type LibraryMemory,
  type LibraryQuery,
  type LibraryRow,
  lacksLibrary,
  libraryRows,
} from '@simple/chat-core'
import { dayLabel } from '@simple/i18n'
import { Spinner } from '@simple/ui-web'
import { useCallback, useMemo } from 'react'
import { useLocale } from '../../app/locale'
import { useMedia } from '../../lib/use-media'
import { FileRow, ImageCell, LinkRow } from './library-items'
import { useLibrary } from './use-library'
import { VirtualRows } from './virtual-rows'

const GAP = 6
const HEIGHTS = { day: 40, file: 64, link: 78 }

/** Các hàng của kho, tải thêm khi cuộn tới gần cuối. */
export function LibraryList({ query, memory }: { query: LibraryQuery; memory?: LibraryMemory }) {
  const { t, locale } = useLocale()
  const { tab, conversationId, filter = {} } = query
  const { items, error, more } = useLibrary(query, memory)
  const all = !conversationId
  const [medium, wide] = [useMedia('(min-width: 600px)'), useMedia('(min-width: 1180px)')]
  const columns = all && wide ? 7 : all && medium ? 5 : 3
  const rows = useMemo(
    () => libraryRows(items ?? [], { tab, columns, dayOf: (iso) => dayLabel(iso, locale) }),
    [items, tab, columns, locale],
  )
  const files = useMemo(() => items?.filter(isFile) ?? [], [items])
  const heightOf = useCallback(
    (row: LibraryRow, width: number) =>
      row.type === 'images' ? (width - GAP * (columns - 1)) / columns + GAP : HEIGHTS[row.type],
    [columns],
  )
  if (!items) {
    return (
      <div className="grid flex-1 place-items-center px-6 text-center text-accent">
        {error ? (
          <p className="text-danger">
            {all && lacksLibrary(error) ? t('storage.oldServer') : describeError(t, error)}
          </p>
        ) : (
          <Spinner size={28} />
        )}
      </div>
    )
  }
  if (items.length === 0) {
    const { empty } = LIBRARY_TABS.find(({ id }) => id === tab) ?? LIBRARY_TABS[0]
    return (
      <p className="px-6 pt-10 text-center text-sm text-muted">
        {t(Object.keys(filter).length > 0 ? 'storage.noMatch' : empty)}
      </p>
    )
  }
  return (
    <VirtualRows
      rows={rows}
      heightOf={heightOf}
      onEnd={more}
      className="px-4 pb-6"
      startAt={memory?.scroll ?? 0}
      onScroll={(top) => {
        if (memory) memory.scroll = top
      }}
    >
      {(row) => {
        if (row.type === 'day') {
          return <h3 className="pt-3.5 text-[13px] font-semibold text-muted">{row.day}</h3>
        }
        if (row.type === 'file') return <FileRow item={row.item} among={files} all={all} />
        if (row.type === 'link') return <LinkRow item={row.item} all={all} />
        return (
          <div
            className="grid"
            style={{ gap: GAP, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {row.items.map((item) => (
              <ImageCell key={item.file.id} item={item} among={files} />
            ))}
          </div>
        )
      }}
    </VirtualRows>
  )
}
