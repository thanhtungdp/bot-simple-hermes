import { Spinner } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

export function Loading() {
  const { t } = useLocale()
  return (
    <div role="status" className="grid h-full place-items-center text-accent">
      <span className="sr-only">{t('common.loading')}</span>
      <Spinner size={32} />
    </div>
  )
}
