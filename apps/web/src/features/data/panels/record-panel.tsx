import { cellText, dataApi, describeError, isOverdue, type TableRows } from '@simple/chat-core'
import type { CellValue, Field, Table, TableRecord } from '@simple/contracts'
import { Button, Spinner, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import { useNameOf } from '../use-data'
import { Panel } from './panel'
import { RecordField } from './record-field'
import { RecordHistory } from './record-history'
import { RelatedRecords } from './related-records'

/** Dòng nằm trong phần lưới đã tải thì dùng luôn, không thì đọc riêng. */
function useRecord(table: Table, rows: TableRows, id: string) {
  const version = useStore(rows.store, (state) => state.version)
  const [own, setOwn] = useState<TableRecord>()
  const [error, setError] = useState<unknown>()
  const known = rows.find(id)
  const missing = !known
  useEffect(() => {
    if (!missing) return
    let current = true
    dataApi.record(table.id, id).then(
      (record) => current && setOwn(record),
      (failure) => current && setError(failure),
    )
    return () => {
      current = false
    }
  }, [table.id, id, missing, version])
  return { record: known ?? (own?.id === id ? own : undefined), setOwn, error }
}

export function RecordPanel(props: {
  table: Table
  rows: TableRows
  id: string
  onClose: () => void
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { table, rows, id, onClose } = props
  const { record, setOwn, error } = useRecord(table, rows, id)
  const editable = table.level === 'edit'
  const [primary] = table.fields
  if (!record || !primary) {
    return (
      <Panel title={table.name} onClose={onClose}>
        {error ? <p className="text-danger">{describeError(t, error)}</p> : <Spinner />}
      </Panel>
    )
  }
  const change = async (field: Field, value: CellValue) => {
    setOwn({ ...record, fields: { ...record.fields, [field.id]: value } })
    if (!(await rows.edit(record, { [field.id]: value }))) setOwn(record)
  }
  const remove = async () => {
    if (!(await rows.remove([id]))) return
    toast(t('data.rowDeleted'))
    onClose()
  }
  const title = cellText(primary, record.fields[primary.id], nameOf, locale) || t('data.unnamed')
  return (
    <Panel title={title} onClose={onClose}>
      <div className="flex flex-col gap-2">
        {table.fields.map((field) => (
          <RecordField
            key={field.id}
            field={field}
            value={record.fields[field.id]}
            overdue={isOverdue(field, record, table.fields)}
            editable={editable}
            onChange={(value) => void change(field, value)}
          />
        ))}
      </div>
      <RelatedRecords tableId={table.id} id={id} />
      <RecordHistory tableId={table.id} id={id} updatedAt={record.updatedAt} />
      {editable && (
        <Button variant="quiet" className="self-start text-danger" onClick={() => void remove()}>
          {t('data.deleteRow')}
        </Button>
      )}
    </Panel>
  )
}
