import { dataApi } from '@simple/chat-core'
import type { Base } from '@simple/contracts'
import { Button } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useDataStore } from '../use-data'
import { DeleteDialog } from './delete-dialog'
import { NameSection } from './name-section'
import { Panel } from './panel'

export function BasePanel(props: { base: Base; onClose: () => void; onDeleted: () => void }) {
  const { t } = useLocale()
  const store = useDataStore()
  const { base, onClose } = props
  const [deleting, setDeleting] = useState(false)
  return (
    <Panel over title={base.name} onClose={onClose}>
      <NameSection
        key={base.name}
        label={t('data.baseName')}
        item={base}
        fallback="folder"
        onSave={async (change) => {
          await dataApi.updateBase(base.id, change)
          await store.refreshBases()
        }}
      />
      <Button variant="quiet" className="self-start text-danger" onClick={() => setDeleting(true)}>
        {t('data.deleteBase')}
      </Button>
      {deleting && (
        <DeleteDialog
          item={{ kind: 'base', id: base.id, name: base.name }}
          onDeleted={props.onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </Panel>
  )
}
