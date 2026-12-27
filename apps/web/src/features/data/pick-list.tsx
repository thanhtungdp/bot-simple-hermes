import { searchKey } from '@simple/i18n'
import { cx, Icon, Spinner } from '@simple/ui-web'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'

export interface PickItem {
  id: string
  /** Chữ để tìm. */
  label: string
  view?: ReactNode
}

/** Còn cách cuối chừng này điểm thì lấy thêm. */
const NEAR_END = 1_500

/** Danh sách chọn có ô tìm, đi lại bằng phím mũi tên. */
export function PickList(props: {
  label: string
  items: readonly PickItem[] | undefined
  selected: readonly string[]
  onPick: (id: string) => void
  /** Có thì nơi gọi tự tìm, danh sách chỉ hiện kết quả. */
  onSearch?: (text: string) => void
  /** Sắp cuộn hết danh sách. */
  onEnd?: () => void
  /** Hàng nằm giữa ô tìm và danh sách. */
  bar?: ReactNode
  empty?: string
}) {
  const { t } = useLocale()
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const { items, onSearch } = props
  const chosen = new Set(props.selected)
  const wanted = searchKey(text.trim())
  const found = onSearch
    ? items
    : items?.filter(({ label }) => !wanted || searchKey(label).includes(wanted))
  const current = Math.min(at, Math.max(0, (found?.length ?? 0) - 1))

  useEffect(() => {
    list.current?.children[current]?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      setAt(Math.max(0, Math.min((found?.length ?? 1) - 1, current + step)))
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.stopPropagation()
      const item = found?.[current]
      if (item) props.onPick(item.id)
    }
  }
  return (
    <div className="flex w-64 flex-col gap-1">
      <input
        type="search"
        aria-label={props.label}
        placeholder={t('data.pickSearch')}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setAt(0)
          onSearch?.(event.target.value.trim())
        }}
        onKeyDown={onKeyDown}
        className="h-10 rounded-xl bg-secondary px-3 text-ink outline-none"
      />
      {!found && (
        <span className="grid h-20 place-items-center text-accent">
          <Spinner />
        </span>
      )}
      {props.bar}
      <div
        ref={list}
        role="listbox"
        aria-label={props.label}
        onScroll={({ currentTarget: { scrollTop, clientHeight, scrollHeight } }) => {
          if (scrollHeight - scrollTop - clientHeight < NEAR_END) props.onEnd?.()
        }}
        className="max-h-64 overflow-y-auto"
      >
        {found?.map(({ id, label, view }, index) => (
          <button
            key={id}
            type="button"
            role="option"
            aria-selected={chosen.has(id)}
            onPointerEnter={() => setAt(index)}
            onClick={() => props.onPick(id)}
            className={cx(
              'flex min-h-10 w-full items-center gap-2 rounded-xl px-2.5 text-left [contain-intrinsic-size:auto_40px] [content-visibility:auto]',
              index === current && 'bg-hover',
            )}
          >
            <span className="flex min-w-0 flex-1">
              {view ?? <span className="truncate">{label}</span>}
            </span>
            {chosen.has(id) && (
              <span className="text-accent">
                <Icon name="check" size={18} />
              </span>
            )}
          </button>
        ))}
      </div>
      {found?.length === 0 && (
        <p className="px-3 py-3 text-sm text-muted">{props.empty ?? t('data.pickNone')}</p>
      )}
    </div>
  )
}
