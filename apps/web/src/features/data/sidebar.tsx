import { tableLook } from '@simple/chat-core'
import type { Base, TableSummary } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { Button, cx, Icon, IconButton, Spinner, useContextMenu } from '@simple/ui-web'
import { NavLink } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useColumns } from '../../lib/use-media'
import { LookIcon } from './look-icon'
import { SensitivityMark } from './sensitivity'
import { setSidebarOpen, toggleFolded, useFolded } from './sidebar-store'
import { isBuildable, useCanBuild, useData, useDataStore } from './use-data'
import { type SidebarActions, useSidebarMenu } from './use-sidebar-menu'

const ROW = 'flex min-h-11 w-full items-center gap-2.5 rounded-xl pr-3 pl-2 text-left'

function TableRow({ table }: { table: TableSummary }) {
  const { locale } = useLocale()
  const store = useDataStore()
  return (
    <NavLink
      to={`/data/${table.id}`}
      onPointerEnter={() => store.glance(table.id)}
      data-table={table.id}
      draggable={false}
      className={({ isActive }) =>
        cx(ROW, isActive ? 'row-selected font-semibold' : 'hover:bg-hover')
      }
    >
      <LookIcon look={tableLook(table)} size="small" />
      <span title={table.name} className="min-w-0 flex-1 truncate">
        {table.name}
      </span>
      <SensitivityMark item={table} />
      <span className="text-[13px] text-muted tabular-nums">
        {formatNumber(table.count, locale)}
      </span>
    </NavLink>
  )
}

function BaseSection(props: {
  base: Base
  onNewTable: () => void
  onMore: (button: HTMLElement) => void
}) {
  const { t } = useLocale()
  const { base } = props
  const folded = useFolded(base.id)
  const builds = useCanBuild() && isBuildable(base)
  return (
    <section className="mb-3">
      <div data-base={base.id} className="flex min-h-11 items-center">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={!folded}
            onClick={() => toggleFolded(base.id)}
            className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl px-2 text-left text-[14px] font-semibold hover:bg-hover"
          >
            <LookIcon look={tableLook(base, 'folder')} size="small" />
            <span title={base.name} className="truncate">
              {base.name}
            </span>
            <span className="text-muted">
              <Icon name={folded ? 'next' : 'chevronDown'} size={14} />
            </span>
          </button>
        </h2>
        {builds && (
          <>
            <IconButton
              icon="plus"
              label={t('data.addTableTo', { name: base.name })}
              onClick={props.onNewTable}
              className="size-10 text-muted"
            />
            <IconButton
              icon="more"
              label={t('data.moreFor', { name: base.name })}
              onClick={(event) => props.onMore(event.currentTarget)}
              className="size-10 text-muted"
            />
          </>
        )}
      </div>
      {!folded && base.tables.length > 0 && (
        <NavLink
          to={`/data/b/${base.id}`}
          className={({ isActive }) =>
            cx(ROW, 'pl-3.5', isActive ? 'row-selected font-semibold' : 'hover:bg-hover')
          }
        >
          <span className="text-muted">
            <Icon name="chart" size={18} />
          </span>
          {t('dash.title')}
        </NavLink>
      )}
      {!folded && base.tables.map((table) => <TableRow key={table.id} table={table} />)}
      {!folded && builds && base.tables.length === 0 && (
        <button
          type="button"
          onClick={props.onNewTable}
          className={cx(ROW, 'pl-3 text-muted hover:bg-hover')}
        >
          <Icon name="plus" size={18} />
          {t('data.addTable')}
        </button>
      )}
    </section>
  )
}

/** Các bộ dữ liệu và bảng mà mình xem được. */
export function Sidebar(props: { onNewBase: () => void } & SidebarActions) {
  const { t } = useLocale()
  const bases = useData((state) => state.bases)
  const builds = useCanBuild()
  const writes = useMe().permissions.includes('data.write')
  const narrow = useColumns() === 1
  const { baseMenu, tableMenu } = useSidebarMenu(props)
  const { area, menu, openAt } = useContextMenu({
    moreLabel: t('common.more'),
    build: (target) => {
      const { table, base } =
        target.closest<HTMLElement>('[data-table], [data-base]')?.dataset ?? {}
      return table ? tableMenu(table) : base ? baseMenu(base) : undefined
    },
  })
  return (
    <section
      aria-label={t('nav.data')}
      className="pane flex h-full min-w-0 flex-col overflow-hidden border-line sm:border-r"
    >
      <div className="flex items-center pt-3 pr-3 pb-2 pl-5">
        <h1 className="flex-1 text-2xl font-bold">{t('nav.data')}</h1>
        {builds && <IconButton icon="plus" label={t('data.newBase')} onClick={props.onNewBase} />}
        {!narrow && (
          <IconButton
            icon="barLeft"
            label={t('data.hideSidebar')}
            onClick={() => setSidebarOpen(false)}
            className="text-muted"
          />
        )}
      </div>
      <div {...area} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 select-none">
        {!bases && (
          <span className="grid h-24 place-items-center text-accent">
            <Spinner />
          </span>
        )}
        {bases?.length === 0 && (
          <p className="px-3 py-4 text-muted">{t(builds ? 'data.noBases' : 'data.noAccess')}</p>
        )}
        {bases?.map((base) => (
          <BaseSection
            key={base.id}
            base={base}
            onNewTable={() => props.onNewTable(base.id)}
            onMore={(button) => openAt(button, baseMenu(base.id))}
          />
        ))}
        {builds && bases?.length === 0 && (
          <Button variant="secondary" className="w-full" onClick={props.onNewBase}>
            {t('data.newBase')}
          </Button>
        )}
      </div>
      {writes && Boolean(bases?.length) && (
        <div className="border-t border-line px-2 py-2">
          <NavLink
            to="/data/trash"
            className={({ isActive }) =>
              cx(ROW, 'pl-3.5 text-muted', isActive ? 'row-selected' : 'hover:bg-hover')
            }
          >
            <Icon name="trash" size={18} />
            {t('data.trash')}
          </NavLink>
        </div>
      )}
      {menu}
    </section>
  )
}
