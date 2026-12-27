import { columnType, dataApi, describeError, TYPE_ICONS, typeLabel } from '@simple/chat-core'
import type { Field, Table } from '@simple/contracts'
import { Button, Icon, IconButton, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../../app/locale'
import { SensitivityMark, SensitivityPick } from '../sensitivity'
import { useDataStore } from '../use-data'
import { DeleteDialog } from './delete-dialog'
import { NameSection } from './name-section'
import { Panel } from './panel'

/** Đổi tên bảng, xem lại và xếp thứ tự các cột. */
export function TablePanel(props: {
  table: Table
  onClose: () => void
  /** Trống khi không được chia sẻ. */
  onShare: (() => void) | undefined
  onField: (field: Field | undefined) => void
  onDeleted: () => void
}) {
  const { t } = useLocale()
  const store = useDataStore()
  const { table, onClose } = props
  const [deleting, setDeleting] = useState(false)
  const [moving, setMoving] = useState(false)
  const move = async (field: Field, position: number) => {
    setMoving(true)
    try {
      await dataApi.updateField(field.id, { position })
      await store.refreshTable(table.id)
    } finally {
      setMoving(false)
    }
  }
  return (
    <Panel
      title={table.name}
      onClose={onClose}
      actions={
        props.onShare && (
          <IconButton
            icon="users"
            label={t('data.share')}
            onClick={props.onShare}
            className="text-muted"
          />
        )
      }
    >
      <NameSection
        key={table.name}
        label={t('data.tableName')}
        item={table}
        onSave={async (change) => {
          await dataApi.updateTable(table.id, change)
          await Promise.all([store.refreshTable(table.id), store.refreshBases()])
        }}
      />
      <SensitivityPick
        value={table.sensitivity}
        onChange={async (level) => {
          try {
            await dataApi.setLabels(table.id, { table: level })
            await Promise.all([store.refreshTable(table.id), store.refreshBases()])
          } catch (error) {
            toast(describeError(t, error))
          }
        }}
      />
      <section>
        <h3 className="mb-1.5 font-semibold">{t('data.fields')}</h3>
        <ul>
          {table.fields.map((field, index) => (
            <li key={field.id} className="flex min-h-12 items-center border-t border-line">
              <button
                type="button"
                onClick={() => props.onField(field)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left hover:bg-hover"
              >
                <span className="text-muted">
                  <Icon name={TYPE_ICONS[columnType(field)]} size={18} />
                </span>
                <span className="min-w-0 flex-1 truncate">{field.name}</span>
                <SensitivityMark item={field} />
                <span className="text-[13px] text-muted">{t(typeLabel(columnType(field)))}</span>
              </button>
              <button
                type="button"
                aria-label={t('data.moveUp', { name: field.name })}
                title={t('data.moveUp', { name: field.name })}
                disabled={index < 2 || moving}
                onClick={() => void move(field, index - 1)}
                className="grid size-10 place-items-center text-muted disabled:opacity-30"
              >
                <Icon name="chevronUp" size={18} />
              </button>
              <button
                type="button"
                aria-label={t('data.moveDown', { name: field.name })}
                title={t('data.moveDown', { name: field.name })}
                disabled={index === 0 || index === table.fields.length - 1 || moving}
                onClick={() => void move(field, index + 1)}
                className="grid size-10 place-items-center text-muted disabled:opacity-30"
              >
                <Icon name="chevronDown" size={18} />
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          icon="plus"
          className="mt-3"
          onClick={() => props.onField(undefined)}
        >
          {t('data.addField')}
        </Button>
      </section>
      <Button variant="quiet" className="self-start text-danger" onClick={() => setDeleting(true)}>
        {t('data.deleteTable')}
      </Button>
      {deleting && (
        <DeleteDialog
          item={{ kind: 'table', id: table.id, name: table.name }}
          onDeleted={props.onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </Panel>
  )
}
