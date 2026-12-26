import { dataApi, describeError, type RowsQuery, TableRows } from '@simple/chat-core'
import type { Field, Table, View } from '@simple/contracts'
import { Button, Icon, IconButton, toast } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { Grid } from './grid/grid'
import type { HeaderActions } from './grid/grid-header'
import { MainHeader } from './main-header'
import { FieldPanel } from './panels/field-panel'
import { RecordPanel } from './panels/record-panel'
import { TablePanel } from './panels/table-panel'
import { FilterMenu } from './toolbar/filter-menu'
import { freshCondition, isComplete } from './toolbar/filter-ops'
import { HideMenu } from './toolbar/hide-menu'
import { SortMenu } from './toolbar/sort-menu'
import { ViewTabs } from './toolbar/view-tabs'
import { useCanBuild, useData } from './use-data'
import { useViewConfig } from './use-view-config'

/** Giữ các dòng của bảng đang mở, nghe thay đổi của người khác. */
function useRows(table: Table, query: RowsQuery) {
  const { t } = useLocale()
  const engine = useEngine()
  const [rows] = useState(
    () => new TableRows(table.id, dataApi, (error) => toast(describeError(t, error))),
  )
  const key = JSON.stringify(query)
  // Chỉ hỏi lại máy chủ khi nội dung câu hỏi thật sự đổi.
  useEffect(() => rows.open(JSON.parse(key), table.count), [rows, key])
  useEffect(
    () =>
      engine.onData((event) => {
        if (event.type === 'resync') rows.refresh()
        if (event.type === 'records' && event.tableId === table.id) rows.refresh()
      }),
    [engine, rows, table.id],
  )
  useEffect(() => () => rows.close(), [rows])
  return rows
}

type Side = { kind: 'table' } | { kind: 'field'; field: Field | undefined }

export function TableView(props: { table: Table; view: View; onBack: (() => void) | undefined }) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const { recordId } = useParams()
  const [, setParams] = useSearchParams()
  const { table, view, onBack } = props
  const base = useData((state) => state.bases?.find(({ id }) => id === table.baseId))
  const editable = table.level === 'edit'
  const builds = useCanBuild() && editable
  const { config, change } = useViewConfig(table, view)
  const [search, setSearch] = useState('')
  const [typed, setTyped] = useState('')
  const [side, setSide] = useState<Side>()

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 200)
    return () => clearTimeout(timer)
  }, [typed])

  const query = useMemo<RowsQuery>(() => {
    const alive = ({ field }: { field: string }) => table.fields.some(({ id }) => id === field)
    const { filter, sorts } = config
    return {
      filter: {
        ...filter,
        conditions: filter.conditions.filter((item) => alive(item) && isComplete(item)),
      },
      sorts: sorts.filter(alive),
      search,
      measures: table.fields.filter(({ type }) => type === 'money').map(({ id }) => id),
    }
  }, [table.fields, config.filter, config.sorts, search])
  const rows = useRows(table, query)
  // Đổi kiểu cột làm giá trị đang giữ trên máy không còn đúng.
  const shape = table.fields.map(({ id, type }) => id + type).join()
  useEffect(() => rows.refresh(), [rows, shape])
  const canUndo = useStore(rows.store, (state) => state.canUndo)

  const path = `/data/${table.id}`
  const keepView = (to: string) => navigate({ pathname: to, search: `?v=${view.id}` })
  const open = (id: string) => {
    setSide(undefined)
    keepView(`${path}/r/${id}`)
  }
  const show = (next: Side | undefined) => {
    setSide(next)
    if (recordId) keepView(path)
  }
  const add = async () => {
    const id = await rows.add()
    if (id) open(id)
  }

  const header: HeaderActions = {
    onSort: (field, desc) => change({ sorts: [{ field: field.id, desc }] }),
    onFilter: (field) =>
      change({
        filter: {
          ...config.filter,
          conditions: [...config.filter.conditions, freshCondition(field)],
        },
      }),
    onHide: (field) => change({ hidden: [...config.hidden, field.id] }),
    onWidth: (field, width) => change({ widths: { ...config.widths, [field.id]: width } }),
    ...(builds && {
      onEdit: (field: Field) => show({ kind: 'field', field }),
      onAdd: () => show({ kind: 'field', field: undefined }),
    }),
  }
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <MainHeader
          title={table.name}
          above={base?.name}
          onBack={onBack}
          onSettings={builds ? () => show({ kind: 'table' }) : undefined}
        >
          {canUndo && (
            <IconButton
              icon="undo"
              label={t('data.undo')}
              onClick={() => void rows.undo()}
              className="text-muted"
            />
          )}
          {editable && <Button onClick={() => void add()}>{t('data.addRow')}</Button>}
        </MainHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pb-3">
          <ViewTabs
            table={table}
            view={view}
            onPick={(id) => setParams({ v: id }, { replace: true })}
          />
          <div className="ml-auto flex flex-wrap items-center">
            <FilterMenu
              fields={table.fields}
              filter={config.filter}
              onChange={(filter) => change({ filter })}
            />
            <SortMenu
              fields={table.fields}
              sorts={config.sorts}
              onChange={(sorts) => change({ sorts })}
            />
            <HideMenu
              fields={table.fields}
              hidden={config.hidden}
              onChange={(hidden) => change({ hidden })}
            />
            <label className="ml-2 flex h-10 w-48 items-center gap-2 rounded-xl border-[1.5px] border-field-line px-3 text-muted focus-within:border-accent">
              <Icon name="search" size={18} />
              <input
                type="search"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={t('data.search')}
                aria-label={t('data.search')}
                className="min-w-0 flex-1 bg-transparent text-ink outline-none"
              />
            </label>
          </div>
        </div>
        <Grid
          table={table}
          rows={rows}
          config={config}
          editable={editable}
          openedId={recordId}
          onOpen={open}
          onAddRow={() => void add()}
          header={header}
        />
      </div>
      {recordId && (
        <RecordPanel
          key={recordId}
          table={table}
          rows={rows}
          id={recordId}
          onClose={() => keepView(path)}
        />
      )}
      {!recordId && side?.kind === 'field' && (
        <FieldPanel
          key={side.field?.id ?? 'new'}
          table={table}
          field={side.field}
          onClose={() => setSide(undefined)}
        />
      )}
      {!recordId && side?.kind === 'table' && (
        <TablePanel
          table={table}
          onClose={() => setSide(undefined)}
          onField={(field) => setSide({ kind: 'field', field })}
          onDeleted={() => navigate('/data')}
        />
      )}
    </div>
  )
}
