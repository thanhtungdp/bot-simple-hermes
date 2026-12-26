import type { Base } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { Button, cx, Icon, IconButton, Spinner } from '@simple/ui-web'
import { NavLink } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useCanBuild, useData } from './use-data'

const ROW = 'flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left'

function BaseSection(props: { base: Base; onSettings: () => void; onNewTable: () => void }) {
  const { t, locale } = useLocale()
  const { base } = props
  const builds = useCanBuild() && base.level === 'edit'
  return (
    <section className="mb-4">
      <div className="flex min-h-10 items-center pl-3">
        <h2 className="min-w-0 flex-1 truncate text-[14px] font-semibold text-muted">
          {base.name}
        </h2>
        {builds && (
          <IconButton
            icon="tune"
            label={t('data.baseSettings', { name: base.name })}
            onClick={props.onSettings}
            className="size-10 text-muted"
          />
        )}
      </div>
      {base.tables.map((table) => (
        <NavLink
          key={table.id}
          to={`/data/${table.id}`}
          className={({ isActive }) =>
            cx(ROW, isActive ? 'row-selected font-semibold' : 'hover:bg-hover')
          }
        >
          <span className="min-w-0 flex-1 truncate">{table.name}</span>
          <span className="text-[13px] text-muted tabular-nums">
            {formatNumber(table.count, locale)}
          </span>
        </NavLink>
      ))}
      {builds && (
        <button
          type="button"
          onClick={props.onNewTable}
          className={cx(ROW, 'text-muted hover:bg-hover')}
        >
          <Icon name="plus" size={18} />
          {t('data.addTable')}
        </button>
      )}
    </section>
  )
}

/** Các bộ dữ liệu và bảng mà mình xem được. */
export function Sidebar(props: {
  onNewBase: () => void
  onNewTable: (baseId: string) => void
  onBaseSettings: (baseId: string) => void
}) {
  const { t } = useLocale()
  const bases = useData((state) => state.bases)
  const builds = useCanBuild()
  const writes = useMe().permissions.includes('data.write')
  return (
    <section
      aria-label={t('nav.data')}
      className="pane flex h-full min-w-0 flex-col overflow-hidden border-line sm:border-r"
    >
      <div className="flex items-center pt-3 pr-3 pb-2 pl-5">
        <h1 className="flex-1 text-2xl font-bold">{t('nav.data')}</h1>
        {builds && <IconButton icon="plus" label={t('data.newBase')} onClick={props.onNewBase} />}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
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
            onSettings={() => props.onBaseSettings(base.id)}
            onNewTable={() => props.onNewTable(base.id)}
          />
        ))}
        {builds && (
          <Button variant="secondary" className="w-full" onClick={props.onNewBase}>
            {t('data.newBase')}
          </Button>
        )}
        {writes && Boolean(bases?.length) && (
          <NavLink
            to="/data/trash"
            className={({ isActive }) =>
              cx(ROW, 'mt-4 text-muted', isActive ? 'row-selected' : 'hover:bg-hover')
            }
          >
            <Icon name="trash" size={18} />
            {t('data.trash')}
          </NavLink>
        )}
      </div>
    </section>
  )
}
