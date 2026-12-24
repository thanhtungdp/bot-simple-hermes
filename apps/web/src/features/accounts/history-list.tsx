import { Button, Spinner } from '@simple/ui-web'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'

const PAGE = 30

/** Danh sách mới nhất trước, bấm để xem cũ hơn. */
export function HistoryList<T extends { id: string }>({
  load,
  render,
}: {
  load: (page: { before?: string; limit: number }) => Promise<{ items: T[] }>
  render: (item: T) => ReactNode
}) {
  const { t } = useLocale()
  const [items, setItems] = useState<T[]>()
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()

  const read = useCallback(
    async (before?: string) => {
      setBusy(true)
      try {
        const next = (await load({ before, limit: PAGE })).items
        setItems((old) => (before ? [...(old ?? []), ...next] : next))
        setMore(next.length === PAGE)
        setError(undefined)
      } catch (failure) {
        setError(failure)
      }
      setBusy(false)
    },
    [load],
  )
  useEffect(() => void read(), [read])

  if (error) return <p className="text-danger">{describeError(t, error)}</p>
  if (!items) return <Spinner />
  if (items.length === 0) return <p className="text-muted">{t('history.empty')}</p>
  return (
    <>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="py-3">
            {render(item)}
          </li>
        ))}
      </ul>
      {more && (
        <Button
          variant="quiet"
          loading={busy}
          className="mt-2 w-full"
          onClick={() => void read(items.at(-1)?.id)}
        >
          {t('history.more')}
        </Button>
      )}
    </>
  )
}

/** Một dòng nhật ký: việc gì, chi tiết, và lúc nào ở bên phải. */
export function HistoryRow({
  title,
  detail,
  time,
  bad = false,
}: {
  title: string
  detail: string
  time: string
  bad?: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="min-w-0 flex-1">
        <span className={bad ? 'block font-semibold text-danger' : 'block font-semibold'}>
          {title}
        </span>
        <span className="block text-[13px] text-muted wrap-anywhere">{detail}</span>
      </span>
      <time className="shrink-0 text-[13px] text-muted">{time}</time>
    </div>
  )
}
