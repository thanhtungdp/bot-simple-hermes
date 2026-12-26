import { dataApi } from '@simple/chat-core'
import { useLocale } from '../../../app/locale'
import { ConfirmDialog } from '../../settings/confirm-dialog'
import { useDataStore } from '../use-data'

export interface Doomed {
  kind: 'base' | 'table'
  id: string
  name: string
}

/** Hỏi lại trước khi bỏ cả bảng hoặc bộ dữ liệu vào thùng rác. */
export function DeleteDialog(props: { item: Doomed; onClose: () => void; onDeleted: () => void }) {
  const { t } = useLocale()
  const store = useDataStore()
  const { kind, id, name } = props.item
  const action = t(kind === 'base' ? 'data.deleteBase' : 'data.deleteTable')
  return (
    <ConfirmDialog
      title={`${action}: ${name}`}
      body={t('data.trashHint')}
      action={action}
      danger
      onConfirm={async () => {
        await (kind === 'base' ? dataApi.deleteBase(id) : dataApi.deleteTable(id))
        await store.refreshBases()
        props.onDeleted()
      }}
      onClose={props.onClose}
    />
  )
}
