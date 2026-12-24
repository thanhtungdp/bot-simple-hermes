import { Dialog, Tabs } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { AuditList } from './audit-list'
import { SignInList } from './sign-in-list'

/** Nhật ký của cả công ty. */
export function LogDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  const [tab, setTab] = useState<'signIns' | 'actions'>('signIns')
  return (
    <Dialog open wide onClose={onClose} title={t('history.title')} closeLabel={t('common.close')}>
      <Tabs
        label={t('history.title')}
        value={tab}
        onChange={setTab}
        items={[
          { value: 'signIns', label: t('history.signIns'), content: <SignInList /> },
          { value: 'actions', label: t('history.actions'), content: <AuditList /> },
        ]}
      />
    </Dialog>
  )
}
