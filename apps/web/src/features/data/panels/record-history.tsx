import { dataApi } from '@simple/chat-core'
import type { RecordChange } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
import { Button } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'

const PAGE = 30

function Entry({ item }: { item: RecordChange }) {
  const { t, locale } = useLocale()
  return (
    <li className="border-t border-line py-2.5 text-[14px]">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{item.actorName}</span>
        <time className="text-[13px] text-muted">{momentLabel(item.createdAt, locale)}</time>
      </span>
      {item.action !== 'updated' && <span className="block">{t(`data.did.${item.action}`)}</span>}
      {item.changes.map(({ field, from, to }) => (
        <span key={field} className="block wrap-anywhere">
          {from
            ? t('data.changed', { field, from, to: to || t('data.blank') })
            : t('data.filled', { field, to: to || t('data.blank') })}
        </span>
      ))}
    </li>
  )
}

export function RecordHistory(props: { tableId: string; id: string; updatedAt: string }) {
  const { t } = useLocale()
  const { tableId, id, updatedAt } = props
  const [items, setItems] = useState<RecordChange[]>([])
  const [more, setMore] = useState(false)
  const load = async (before?: string) => {
    const page = await dataApi.history(tableId, id, before)
    setItems((current) => (before ? [...current, ...page.items] : page.items))
    setMore(page.items.length === PAGE)
  }
  // Dòng vừa đổi thì lịch sử cũng dài thêm.
  useEffect(() => {
    load().catch(() => {})
  }, [tableId, id, updatedAt])
  if (items.length === 0) return null
  return (
    <section>
      <h3 className="mb-1.5 font-semibold">{t('data.history')}</h3>
      <ul>
        {items.map((item) => (
          <Entry key={item.id} item={item} />
        ))}
      </ul>
      {more && (
        <Button variant="quiet" onClick={() => void load(items.at(-1)?.id).catch(() => {})}>
          {t('common.more')}
        </Button>
      )}
    </section>
  )
}
