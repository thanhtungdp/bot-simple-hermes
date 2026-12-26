import { dataApi, describeError } from '@simple/chat-core'
import type { TrashItem } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
import { Button, Spinner, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { MainHeader } from './main-header'
import { useCanBuild, useDataStore } from './use-data'

export function TrashView({ onBack }: { onBack: (() => void) | undefined }) {
  const { t, locale } = useLocale()
  const store = useDataStore()
  const builds = useCanBuild()
  const [items, setItems] = useState<TrashItem[]>()
  const [error, setError] = useState<unknown>()
  const [busy, setBusy] = useState<string>()
  useEffect(() => {
    dataApi.trash().then((found) => setItems(found.items), setError)
  }, [])
  const restore = async (item: TrashItem) => {
    setBusy(item.id)
    try {
      await dataApi.restore(item)
      setItems((current) => current?.filter(({ id }) => id !== item.id))
      toast(t('data.restored', { name: item.name || t('data.unnamed') }))
      await store.refreshBases()
    } catch (failure) {
      toast(describeError(t, failure))
    } finally {
      setBusy(undefined)
    }
  }
  return (
    <>
      <MainHeader title={t('data.trash')} onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
        <p className="mb-3 text-muted">{t('data.trashLead')}</p>
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        {!items && !error && <Spinner />}
        {items?.length === 0 && <p>{t('data.trashEmpty')}</p>}
        <ul className="max-w-3xl">
          {items?.map((item) => (
            <li
              key={item.id}
              className="flex min-h-15 items-center gap-3 border-t border-line py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {item.name || t('data.unnamed')}
                </span>
                <span className="block truncate text-[13px] text-muted">
                  {t(`data.kind.${item.kind}`)}
                  {item.place && `, ${item.place}`}, {momentLabel(item.deletedAt, locale)}
                </span>
              </span>
              {(item.kind === 'record' || builds) && (
                <Button
                  variant="secondary"
                  loading={busy === item.id}
                  onClick={() => void restore(item)}
                >
                  {t('data.restore')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
