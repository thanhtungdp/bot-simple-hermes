import { describeError } from '@simple/chat-core'
import { Button, Icon, Spinner } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { FileViewer } from '../files/file-viewer'
import { DashboardView } from './dashboard/dashboard-view'
import { MainHeader } from './main-header'
import { BasePanel } from './panels/base-panel'
import { DeleteDialog, type Doomed } from './panels/delete-dialog'
import { NewBaseDialog } from './panels/new-base-dialog'
import { NewTableDialog } from './panels/new-table-dialog'
import { SharePanel } from './panels/share-panel'
import { Sidebar } from './sidebar'
import { useSidebarOpen } from './sidebar-store'
import { TableView } from './table-view'
import { ImportDialog } from './transfer/import-dialog'
import { TrashView } from './trash-view'
import { useCanBuild, useData, useDataStore } from './use-data'

const LAST = 'simple.lastTable'

function OpenTable({ id, onBack }: { id: string; onBack: (() => void) | undefined }) {
  const { t } = useLocale()
  const store = useDataStore()
  const table = useData((state) => state.tables[id])
  const error = useData((state) => state.error)
  const [params] = useSearchParams()
  useEffect(() => {
    localStorage.setItem(LAST, id)
    void store.refreshTable(id)
  }, [store, id])
  const view = table?.views.find((item) => item.id === params.get('v')) ?? table?.views[0]
  if (table && view) {
    return <TableView key={`${id}${view.id}`} table={table} view={view} onBack={onBack} />
  }
  return (
    <>
      <MainHeader title="" onBack={onBack} />
      <div className="grid flex-1 place-items-center px-6 text-center text-muted">
        {table === null ? (
          <p>{t('data.tableGone')}</p>
        ) : error ? (
          <div className="flex flex-col items-center gap-3">
            <p>{describeError(t, error)}</p>
            <Button variant="secondary" onClick={() => void store.refreshTable(id)}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <Spinner size={32} />
        )}
      </div>
    </>
  )
}

function Welcome({ onNewBase }: { onNewBase: () => void }) {
  const { t } = useLocale()
  const bases = useData((state) => state.bases)
  const builds = useCanBuild()
  if (!bases) return null
  const empty = bases.length === 0
  return (
    <div className="grid flex-1 place-items-center px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <span className="text-accent">
          <Icon name="table" size={48} />
        </span>
        <p className="text-muted">
          {t(empty ? (builds ? 'data.welcome' : 'data.noAccess') : 'data.pickTable')}
        </p>
        {empty && builds && <Button onClick={onNewBase}>{t('data.newBase')}</Button>}
      </div>
    </div>
  )
}

/** Mục Dữ liệu: danh sách bảng bên trái, bảng đang mở bên phải. */
export default function DataPage() {
  const { tableId, baseId } = useParams()
  const opened = tableId ?? baseId
  const navigate = useNavigate()
  const engine = useEngine()
  const store = useDataStore()
  const narrow = useColumns() === 1
  const bases = useData((state) => state.bases)
  const [dialog, setDialog] = useState<
    { newBase: true } | { newTable: string } | { importTo: string }
  >()
  const [settingsId, setSettingsId] = useState<string>()
  const [shareId, setShareId] = useState<string>()
  const [doomed, setDoomed] = useState<Doomed>()
  const sidebar = useSidebarOpen()
  const settings = bases?.find(({ id }) => id === settingsId)
  const shared = bases?.find(({ id }) => id === shareId)

  useEffect(() => {
    void store.refreshBases()
    return engine.onData((event) => {
      if (event.type !== 'tables' && event.type !== 'resync') return
      void store.refreshBases()
      if (tableId && tableId !== 'trash') void store.refreshTable(tableId)
    })
  }, [store, engine, tableId])

  // Vào mục Dữ liệu thì mở lại bảng xem gần nhất. Điện thoại thì hiện danh sách trước.
  useEffect(() => {
    if (opened || narrow || !bases) return
    const tables = bases.flatMap((base) => base.tables)
    const last = tables.find(({ id }) => id === localStorage.getItem(LAST)) ?? tables[0]
    if (last) navigate(`/data/${last.id}`, { replace: true })
  }, [opened, narrow, bases, navigate])

  const back = narrow ? () => navigate('/data') : undefined
  const list = (
    <Sidebar
      onNewBase={() => setDialog({ newBase: true })}
      onNewTable={(newTable) => setDialog({ newTable })}
      onImport={(importTo) => setDialog({ importTo })}
      onBaseSettings={(id) => {
        setShareId(undefined)
        setSettingsId(id)
      }}
      onBaseShare={(id) => {
        setSettingsId(undefined)
        setShareId(id)
      }}
      onTableSettings={(id) => navigate(`/data/${id}`, { state: { side: 'table' } })}
      onTableShare={(id) => navigate(`/data/${id}`, { state: { side: 'share' } })}
      onDelete={setDoomed}
    />
  )
  // Chưa mở bảng nào thì không có nút mở lại thanh bên, nên không gập.
  const shown = narrow ? !opened : sidebar || !opened
  const base = bases?.find(({ id }) => id === baseId)
  return (
    <>
      {shown && <div className={narrow ? 'w-full' : 'list-column shrink-0'}>{list}</div>}
      {(!narrow || opened) && (
        <main className="pane relative flex h-full min-w-0 flex-1 flex-col">
          {tableId === 'trash' ? (
            <TrashView onBack={back} />
          ) : tableId ? (
            <OpenTable key={tableId} id={tableId} onBack={back} />
          ) : base ? (
            <DashboardView key={base.id} base={base} onBack={back} />
          ) : (
            <Welcome onNewBase={() => setDialog({ newBase: true })} />
          )}
        </main>
      )}
      <FileViewer />
      {shared && <SharePanel key={shared.id} base={shared} onClose={() => setShareId(undefined)} />}
      {settings && (
        <BasePanel
          key={settings.id}
          base={settings}
          onClose={() => setSettingsId(undefined)}
          onDeleted={() => {
            setSettingsId(undefined)
            if (settings.id === baseId || settings.tables.some(({ id }) => id === tableId))
              navigate('/data')
          }}
        />
      )}
      {doomed && (
        <DeleteDialog
          item={doomed}
          onClose={() => setDoomed(undefined)}
          onDeleted={() => {
            setDoomed(undefined)
            const owner = bases?.find(({ tables }) => tables.some(({ id }) => id === tableId))
            if ([tableId, baseId, owner?.id].includes(doomed.id)) navigate('/data')
          }}
        />
      )}
      {dialog && 'newBase' in dialog && (
        <NewBaseDialog
          onClose={() => setDialog(undefined)}
          onCreated={({ id, tables: [first] }) => {
            // Mẫu có sẵn bảng thì vào xem luôn, bộ trống thì mời thêm bảng đầu tiên.
            setDialog(first ? undefined : { newTable: id })
            if (first) navigate(`/data/${first.id}`)
          }}
        />
      )}
      {dialog && 'importTo' in dialog && (
        <ImportDialog
          into={{ baseId: dialog.importTo }}
          onClose={() => setDialog(undefined)}
          onDone={(id) => {
            setDialog(undefined)
            navigate(`/data/${id}`)
          }}
        />
      )}
      {dialog && 'newTable' in dialog && (
        <NewTableDialog
          baseId={dialog.newTable}
          onImport={() => setDialog({ importTo: dialog.newTable })}
          onClose={() => setDialog(undefined)}
          onCreated={(id) => {
            setDialog(undefined)
            navigate(`/data/${id}`)
          }}
        />
      )}
    </>
  )
}
