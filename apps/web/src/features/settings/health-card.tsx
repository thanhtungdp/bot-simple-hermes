import type { HealthItem, System } from '@simple/contracts'
import { fileSize } from '@simple/i18n'
import { Button, cx } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { Card } from './card'

export function HealthCard({ system, onCheck }: { system: System; onCheck: () => Promise<void> }) {
  const { t, locale } = useLocale()
  const [checking, setChecking] = useState(false)
  const { health, disk } = system
  const nameOf = ({ id, name }: HealthItem) => (id === 'agent' ? name : t(`system.part.${id}`))
  const check = async () => {
    setChecking(true)
    await onCheck()
    setChecking(false)
  }
  return (
    <Card
      title={t('system.health')}
      action={
        <Button variant="secondary" loading={checking} onClick={check}>
          {t('system.recheck')}
        </Button>
      }
    >
      <ul className="flex flex-col divide-y divide-line">
        {health.map((item, index) => (
          <li key={index} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-semibold break-words">{nameOf(item)}</p>
              {item.id === 'disk' && disk && (
                <p className="text-sm text-muted">
                  {t('system.diskUsed', {
                    used: fileSize(disk.usedBytes, locale),
                    total: fileSize(disk.totalBytes, locale),
                  })}
                </p>
              )}
            </div>
            <span
              className={cx(
                'shrink-0 rounded-full px-3 py-1 text-sm font-semibold',
                item.ok ? 'bg-accent-soft text-accent' : 'bg-danger-soft text-danger',
              )}
            >
              {t(item.ok ? 'system.ok' : 'system.bad')}
            </span>
          </li>
        ))}
        {!health.some(({ id }) => id === 'agent') && (
          <li className="py-3 text-muted">{t('system.noAgent')}</li>
        )}
      </ul>
      <div className="mt-2 border-t border-line pt-4">
        <p className="font-semibold">{t('system.address')}</p>
        <p className="break-all">{system.publicUrl}</p>
        <p className="text-sm text-muted">{t('system.addressHint')}</p>
      </div>
    </Card>
  )
}
