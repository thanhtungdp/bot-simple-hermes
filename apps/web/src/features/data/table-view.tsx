import type { RowsQuery } from '@simple/chat-core'
import type { Field, Table, View } from '@simple/contracts'
import { Button, Icon, IconButton } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { Grid } from './grid/grid'
import type { HeaderActions } from './grid/grid-header'
import { lookOf } from './look'
import { MainHeader } from './main-header'
import { FieldPanel } from './panels/field-panel'
import { RecordPanel } from './panels/record-panel'
import { TablePanel } from './panels/table-panel'
import { DisplayMenu } from './toolbar/display-menu'
import { FilterMenu } from './toolbar/filter-menu'
import { freshCondition, isComplete } from './toolbar/filter-ops'
import { SortMenu } from './toolbar/sort-menu'
import { ViewTabs } from './toolbar/view-tabs'
import { useCanBuild, useData } from './use-data'
import { useRecordActions } from './use-record-actions'
import { useRows } from './use-rows'
import { useViewConfig } from './use-view-config'
import { Calendar } from './views/calendar'
import { CardArea } from './views/card-area'
import { Gallery } from './views/gallery'
import { Kanban } from './views/kanban'

const CARD_VIEWS = { kanban: Kanban, gallery: Gallery, calendar: Calendar }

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
  // Bấm Cài đặt bảng từ thanh bên. Đọc xong thì xóa, để tải lại trang không tự mở ra nữa.
  const { state: asked, pathname, search: params } = useLocation()
  useEffect(() => {
    if (!asked?.settings) return
    setSide({ kind: 'table' })
    navigate(pathname + params, { replace: true, state: null })
  }, [asked, pathname, params, navigate])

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
  const add = async (fields?: Record<string, string>) => {
    const id = await rows.add(fields)
    if (id) open(id)
  }

  const actions = useRecordActions({ table, rows, viewId: view.id, onOpen: open })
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
  const CardView = CARD_VIEWS[view.type === 'grid' ? 'gallery' : view.type]
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <MainHeader
          title={table.name}
          look={lookOf(table)}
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
            config={config}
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
            <DisplayMenu view={view} fields={table.fields} config={config} onChange={change} />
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
        {view.type === 'grid' ? (
          <Grid
            table={table}
            rows={rows}
            config={config}
            editable={editable}
            openedId={recordId}
            onOpen={open}
            onAddRow={() => void add()}
            actionsOf={actions.menu}
            header={header}
          />
        ) : (
          <CardArea actionsOf={actions.menu}>
            <CardView
              table={table}
              rows={rows}
              query={query}
              config={config}
              editable={editable}
              openedId={recordId}
              pathOf={(id) => `${path}/r/${id}?v=${view.id}`}
              onAdd={(fields) => void add(fields)}
            />
          </CardArea>
        )}
      </div>
      {recordId && (
        <RecordPanel
          key={recordId}
          table={table}
          rows={rows}
          id={recordId}
          viewId={view.id}
          onOpen={open}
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
