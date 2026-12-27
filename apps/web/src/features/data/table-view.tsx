import { freshCondition, type GroupNode, localToday, tableLook } from '@simple/chat-core'
import type { CellInput, Field, Table, View } from '@simple/contracts'
import { IconButton, Spinner } from '@simple/ui-web'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { AutomationsPanel } from './automations/automations-panel'
import { FormsPanel } from './forms/forms-panel'
import { Grid } from './grid/grid'
import type { HeaderActions } from './grid/grid-header'
import { useFolded } from './grid/use-folded'
import { MainHeader } from './main-header'
import { FieldPanel } from './panels/field-panel'
import { RecordPanel } from './panels/record-panel'
import { SharePanel } from './panels/share-panel'
import { TablePanel } from './panels/table-panel'
import { SensitivityMark } from './sensitivity'
import { TableToolbar } from './toolbar/table-toolbar'
import { RoomContext, useRoom } from './toolbar/tight'
import { ImportDialog } from './transfer/import-dialog'
import { TransferMenu } from './transfer/transfer-menu'
import { isBuildable, useCanBuild, useCanShare, useData, useDataStore } from './use-data'
import { useWarmLinks } from './use-link-search'
import { useRecordActions } from './use-record-actions'
import { useRows } from './use-rows'
import { groupValues, useTableQuery } from './use-table-query'
import { useUndoKey } from './use-undo-key'
import { useViewConfig } from './use-view-config'
import { Calendar } from './views/calendar'
import { CardArea } from './views/card-area'
import { Gallery } from './views/gallery'
import { Gantt } from './views/gantt'
import { Kanban } from './views/kanban'

const NO_GROUPS: never[] = []
// Thư viện bản đồ nặng, chỉ tải khi có người mở.
const MapView = lazy(() => import('./views/map'))
const CARD_VIEWS = {
  kanban: Kanban,
  gallery: Gallery,
  calendar: Calendar,
  gantt: Gantt,
  map: MapView,
}

type Side =
  | { kind: 'table' }
  | { kind: 'share' }
  | { kind: 'automations' }
  | { kind: 'forms' }
  | { kind: 'field'; field: Field | undefined }

export function TableView(props: { table: Table; view: View; onBack: (() => void) | undefined }) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const { ref: pane, room } = useRoom()
  const { recordId } = useParams()
  const [, setParams] = useSearchParams()
  const { table, view, onBack } = props
  const base = useData((state) => state.bases?.find(({ id }) => id === table.baseId))
  const store = useDataStore()
  const editable = table.level === 'edit'
  const builds = useCanBuild() && isBuildable(table)
  const shares = useCanShare(table.baseId)
  const { config, change } = useViewConfig(table, view)
  const { folded, toggle, foldAll } = useFolded(view.id)
  const [search, setSearch] = useState('')
  const [typed, setTyped] = useState('')
  const [importing, setImporting] = useState(false)
  const [side, setSide] = useState<Side>()
  // Bấm Cài đặt bảng hay Chia sẻ từ thanh bên. Đọc xong thì xóa, để tải lại trang không tự mở ra nữa.
  const { state: asked, pathname, search: params } = useLocation()
  useEffect(() => {
    if (!asked?.side) return
    setSide({ kind: asked.side })
    navigate(pathname + params, { replace: true, state: null })
  }, [asked, pathname, params, navigate])

  useEffect(() => {
    // Bảng đang giữ trọn trên máy thì tìm ngay theo từng chữ gõ.
    const wait = store.wholes.of(table.id)?.isReady ? 0 : 200
    const timer = setTimeout(() => setSearch(typed.trim()), wait)
    return () => clearTimeout(timer)
  }, [typed, store, table.id])

  const query = useTableQuery({ table, view, config, search })
  const rows = useRows(table, query)
  useWarmLinks(editable ? table : undefined)
  const count = useStore(rows.store, (state) => state.count)
  const canUndo = useStore(rows.store, (state) => state.canUndo)
  useUndoKey(rows, canUndo && view.type !== 'grid')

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
  const add = async (fields?: Record<string, CellInput>) => {
    const id = await rows.add(fields)
    if (id) open(id)
  }

  // Hàm thêm dòng tạo mới sau mỗi lần vẽ, còn tiêu đề nhóm thì được nhớ lại.
  const addIn = useRef<(node: GroupNode) => void>(() => {})
  addIn.current = ({ keys }) => void add(groupValues(table, query.groups ?? [], keys))
  const [onAddIn] = useState(() => (node: GroupNode) => addIn.current(node))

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
      <div ref={pane} className="flex min-w-0 flex-1 flex-col">
        <MainHeader
          title={table.name}
          look={tableLook(table)}
          above={base?.name}
          mark={<SensitivityMark item={table} size={18} />}
          onBack={onBack}
          onSettings={builds ? () => show({ kind: 'table' }) : undefined}
        >
          <TransferMenu
            table={table}
            count={count}
            query={() => ({
              filter: query.filter,
              sorts: query.sorts,
              search: query.search || undefined,
              today: localToday(),
              fields: table.fields
                .map(({ id }) => id)
                .filter((id, index) => index === 0 || !config.hidden.includes(id)),
            })}
            onImport={editable ? () => setImporting(true) : undefined}
            onForms={builds ? () => show({ kind: 'forms' }) : undefined}
          />
          {shares && room !== 'narrow' && (
            <IconButton
              icon="users"
              label={t('data.share')}
              onClick={() => show({ kind: 'share' })}
              className="text-muted"
            />
          )}
          {builds && (
            <IconButton
              icon="bolt"
              label={t('automation.title')}
              onClick={() => show({ kind: 'automations' })}
              className="text-muted"
            />
          )}
          {canUndo && (
            <IconButton
              icon="undo"
              label={t('data.undo')}
              onClick={() => void rows.undo()}
              className="text-muted"
            />
          )}
          {editable && (
            <IconButton
              filled
              icon="plus"
              label={t('data.addRow')}
              onClick={() => void add()}
              className="size-10"
            />
          )}
        </MainHeader>
        <RoomContext value={room}>
          <TableToolbar
            table={table}
            view={view}
            config={config}
            onConfig={change}
            onFoldAll={foldAll}
            onView={(id) => setParams({ v: id }, { replace: true })}
            search={typed}
            onSearch={setTyped}
          />
        </RoomContext>
        {view.type === 'grid' ? (
          <Grid
            table={table}
            rows={rows}
            config={config}
            editable={editable}
            openedId={recordId}
            onOpen={open}
            onAddRow={() => void add()}
            groups={query.groups ?? NO_GROUPS}
            measures={query.measures}
            folded={folded}
            onToggleGroup={toggle}
            onAddIn={onAddIn}
            actionsOf={actions.menu}
            header={header}
          />
        ) : (
          <CardArea actionsOf={actions.menu}>
            <Suspense fallback={<Spinner size={28} />}>
              <CardView
                table={table}
                viewId={view.id}
                rows={rows}
                query={query}
                config={config}
                onConfig={change}
                editable={editable}
                openedId={recordId}
                pathOf={(id) => `${path}/r/${id}?v=${view.id}`}
                onAdd={(fields) => void add(fields)}
              />
            </Suspense>
          </CardArea>
        )}
      </div>
      {importing && (
        <ImportDialog
          into={{ table }}
          onClose={() => setImporting(false)}
          onDone={() => {
            setImporting(false)
            rows.refresh()
          }}
        />
      )}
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
      {!recordId && side?.kind === 'automations' && (
        <AutomationsPanel table={table} onClose={() => setSide(undefined)} />
      )}
      {!recordId && side?.kind === 'forms' && (
        <FormsPanel
          table={table}
          onNotify={() => setSide({ kind: 'automations' })}
          onClose={() => setSide(undefined)}
        />
      )}
      {!recordId && side?.kind === 'share' && base && (
        <SharePanel base={base} table={table} onClose={() => setSide(undefined)} />
      )}
      {!recordId && side?.kind === 'table' && (
        <TablePanel
          table={table}
          onClose={() => setSide(undefined)}
          onShare={shares ? () => setSide({ kind: 'share' }) : undefined}
          onField={(field) => setSide({ kind: 'field', field })}
          onDeleted={() => navigate('/data')}
        />
      )}
    </div>
  )
}
