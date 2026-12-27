import type { Holder } from '@simple/chat-core'
import { searchKey } from '@simple/i18n'
import { cx, IconButton } from '@simple/ui-web'
import { type ComponentProps, useState } from 'react'
import { useLocale } from '../../app/locale'
import { HolderFace } from './holders'

/** Danh sách người và bot chưa có ghế, dùng khi đông: có ô tìm, cuộn dọc, kéo thẳng ra sơ đồ. */
export function Roster(props: {
  holders: Holder[]
  grab: (holder: Holder) => ComponentProps<'button'>
  lifted: string | undefined
  hidden: boolean
  onClose: () => void
}) {
  const { t } = useLocale()
  const { holders, grab, lifted, hidden, onClose } = props
  const [text, setText] = useState('')
  const wanted = searchKey(text.trim())
  const found = holders.filter(({ name, title }) =>
    searchKey(`${name} ${title ?? ''}`).includes(wanted),
  )
  return (
    <section
      aria-label={t('chart.unseated')}
      className={cx(
        'absolute bottom-(--chart-low) left-3 z-20 flex h-[min(520px,calc(100%-var(--chart-low)-var(--chart-high)))] w-72 flex-col rounded-3xl border border-line bg-surface p-2',
        'max-sm:right-3 max-sm:max-h-1/2 max-sm:w-auto',
        // Vẫn phải giữ trong trang, vì ngón tay đang bám vào một dòng của danh sách này.
        hidden && 'pointer-events-none opacity-0',
      )}
    >
      <header className="flex items-center pl-2.5">
        <h2 className="flex-1 font-semibold">
          {t('chart.unseated')} <span className="font-normal text-muted">{holders.length}</span>
        </h2>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      <input
        type="search"
        aria-label={t('data.pickSearch')}
        placeholder={t('data.pickSearch')}
        value={text}
        enterKeyHint="search"
        onChange={(event) => setText(event.target.value)}
        // Danh sách lọc ngay lúc gõ, nên Enter chỉ còn việc cất bàn phím.
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className="mx-1 mb-1 h-10 shrink-0 rounded-xl bg-secondary px-3 text-ink outline-none"
      />
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {found.map((holder) => (
          <li key={holder.id}>
            <button
              {...grab(holder)}
              className={cx(
                'flex min-h-12 w-full cursor-grab touch-pan-y items-center gap-2.5 rounded-xl px-2 text-left select-none hover:bg-hover',
                lifted === holder.id && 'opacity-40',
              )}
            >
              <HolderFace holder={holder} size={34} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate">{holder.name}</span>
                {holder.title && (
                  <span className="block truncate text-sm text-muted">{holder.title}</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && holders.length > 0 && (
        <p className="p-3 text-sm text-muted">{t('data.pickNone')}</p>
      )}
    </section>
  )
}
