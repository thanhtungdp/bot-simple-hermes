import { cellText, dataApi, describeError, isOverdue, type TableRows } from '@simple/chat-core'
import type { CellValue, Field, Table, TableRecord } from '@simple/contracts'
import { Dialog, Spinner, Tabs, useContextMenu } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import { useMedia } from '../../../lib/use-media'
import { useRecordMode } from '../record-mode'
import { useNameOf } from '../use-data'
import { useRecordActions } from '../use-record-actions'
import { Panel } from './panel'
import { RecordComments, useCommentCount } from './record-comments'
import { RecordField } from './record-field'
import { RecordHistory } from './record-history'
import { RecordTools } from './record-tools'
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

type Tab = 'details' | 'comments' | 'history'
const TABS: readonly Tab[] = ['details', 'comments', 'history']

/** Thông tin, bình luận và lịch sử của một dòng. Mở bên phải hoặc giữa màn hình tùy người dùng. */
export function RecordPanel(props: {
  table: Table
  rows: TableRows
  id: string
  viewId: string
  onOpen: (id: string) => void
  onClose: () => void
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { table, rows, id, onClose } = props
  const { record, setOwn, error } = useRecord(table, rows, id)
  const comments = useCommentCount({ tableId: table.id, id })
  const mode = useRecordMode()
  const roomy = useMedia('(min-width: 600px)')
  const split = useMedia('(min-width: 900px)') && mode === 'center'
  const centered = roomy && mode === 'center'
  const [params] = useSearchParams()
  const asked = TABS.find((item) => item === params.get('tab')) ?? 'details'
  const [tab, setTab] = useState<Tab>(asked)
  // Bấm vào thông báo của chính dòng đang mở.
  useEffect(() => setTab(asked), [asked])

  const editable = table.level === 'edit'
  const [primary] = table.fields
  const name =
    record && primary ? cellText(primary, record.fields[primary.id], nameOf, locale) : table.name

  const change = async (field: Field, value: CellValue) => {
    if (!record) return
    setOwn({ ...record, fields: { ...record.fields, [field.id]: value } })
    if (!(await rows.edit(record, { [field.id]: value }))) setOwn(record)
  }
  const actions = useRecordActions({
    table,
    rows,
    viewId: props.viewId,
    onOpen: props.onOpen,
    onDeleted: onClose,
  })
  const { menu, openAt } = useContextMenu({ moreLabel: t('common.more'), build: () => undefined })
  const details = record && (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-1 pb-8">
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
    </div>
  )
  const contents = {
    details,
    comments: <RecordComments tableId={table.id} id={id} quiet={split} />,
    history: record && <RecordHistory tableId={table.id} id={id} updatedAt={record.updatedAt} />,
  }
  const labels = {
    details: t('data.tab.details'),
    comments: `${t('data.tab.comments')}${comments > 0 ? ` ${comments}` : ''}`,
    history: t('data.tab.history'),
  }
  const shown = split ? TABS.slice(1) : TABS
  const tabs = (
    <Tabs
      fill
      label={name}
      value={split && tab === 'details' ? 'comments' : tab}
      onChange={setTab}
      items={shown.map((value) => ({ value, label: labels[value], content: contents[value] }))}
    />
  )
  const body = !record ? (
    <div className="grid flex-1 place-items-center px-5">
      {error ? <p className="text-danger">{describeError(t, error)}</p> : <Spinner size={28} />}
    </div>
  ) : split ? (
    <div className="flex min-h-0 flex-1">
      {details}
      <div className="flex w-105 shrink-0 flex-col divider-l">{tabs}</div>
    </div>
  ) : (
    tabs
  )
  const copyLink = actions.copyLink(id)
  const more = actions.inside(id)
  const frame = {
    title: name || t('data.unnamed'),
    onClose,
    actions: (
      <RecordTools
        quick={record && centered ? [copyLink, ...more] : [copyLink]}
        onMore={
          record && !centered
            ? (button) => openAt(button, { label: t('data.moreRow'), actions: more })
            : undefined
        }
        mode={roomy ? mode : undefined}
      />
    ),
  }
  return centered ? (
    <Dialog open full closeLabel={t('common.close')} {...frame}>
      {body}
      {menu}
    </Dialog>
  ) : (
    <Panel bare {...frame}>
      {body}
      {menu}
    </Panel>
  )
}
