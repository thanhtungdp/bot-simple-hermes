import { dataApi, describeError, tableLook, toConfig, WIDGET_ICONS } from '@simple/chat-core'
import type { Base, Period, Widget, WidgetConfig } from '@simple/contracts'
import { PERIODS } from '@simple/contracts/table-values'
import {
  Button,
  type HoldAction,
  Icon,
  IconButton,
  Select,
  Spinner,
  toast,
  useContextMenu,
} from '@simple/ui-web'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../../app/locale'
import { useColumns } from '../../../lib/use-media'
import { useTask } from '../../../lib/use-task'
import { MainHeader } from '../main-header'
import { isBuildable, useCanBuild } from '../use-data'
import { useWidgets } from './use-widgets'
import { WidgetCard } from './widget-card'
import { blankWidget, WidgetPanel } from './widget-panel'

const PERIOD = 'simple.dashPeriod'
const savedPeriod = (): Period =>
  PERIODS.find((period) => period === localStorage.getItem(PERIOD)) ?? 'last30'

/** Các con số đứng một mình ở cuối một hàng hai ô. */
function aloneIn(items: readonly Widget[]) {
  const alone = new Set<string>()
  let half = false
  for (const [index, { id, type }] of items.entries()) {
    half = type === 'number' && !half
    if (half && items[index + 1]?.type !== 'number') alone.add(id)
    if (type !== 'number') half = false
  }
  return alone
}

function Empty(props: { base: Base; builds: boolean; onBuilt: (items: Widget[]) => void }) {
  const { t, locale } = useLocale()
  const { busy, error, run } = useTask()
  const { base, builds, onBuilt } = props
  const usable = base.tables.length > 0
  return (
    <div className="grid flex-1 place-items-center px-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <span className="text-accent">
          <Icon name="chart" size={48} />
        </span>
        <p className="text-muted">{t(usable ? 'dash.empty' : 'dash.noFit')}</p>
        {builds && usable && (
          <Button
            loading={busy}
            onClick={() =>
              void run(async () => onBuilt((await dataApi.suggestWidgets(base.id, locale)).items))
            }
          >
            {t('dash.suggest')}
          </Button>
        )}
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      </div>
    </div>
  )
}

/** Trang tổng quan của một bộ dữ liệu: các con số, biểu đồ và danh sách, theo cùng một kỳ. */
export function DashboardView({ base, onBack }: { base: Base; onBack: (() => void) | undefined }) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const compact = useColumns() === 1
  const builds = useCanBuild() && isBuildable(base)
  const { items, error, stamp, put, reload } = useWidgets(base.id)
  const [period, setPeriod] = useState(savedPeriod)
  const [editing, setEditing] = useState<WidgetConfig & { id?: string }>()
  const [tables, setTables] = useState<string[]>([])

  const attempt = async (next: Widget[], task: () => Promise<unknown>) => {
    put(next)
    try {
      await task()
    } catch (failure) {
      toast(describeError(t, failure))
      void reload()
    }
  }
  const move = (widget: Widget, to: number) => {
    const others = (items ?? []).filter(({ id }) => id !== widget.id)
    void attempt(others.toSpliced(to, 0, widget), () =>
      dataApi.updateWidget(widget.id, { position: to }),
    )
  }
  const remove = (widget: Widget) =>
    void attempt(
      (items ?? []).filter(({ id }) => id !== widget.id),
      async () => {
        await dataApi.deleteWidget(widget.id)
        toast(t('dash.deleted', { name: widget.name }))
      },
    )
  const menuOf = (id: string | undefined) => {
    const index = items?.findIndex((item) => item.id === id) ?? -1
    const widget = items?.[index]
    if (!widget) return undefined
    const shown = tables.includes(widget.id)
    const actions: HoldAction[] = [
      {
        icon: 'table',
        label: t('dash.openTable'),
        onClick: () => navigate(`/data/${widget.tableId}`),
      },
    ]
    if (widget.type === 'bar' || widget.type === 'time') {
      actions.push({
        icon: shown ? WIDGET_ICONS[widget.type] : 'listNumber',
        label: t(shown ? 'dash.asChart' : 'dash.asTable'),
        onClick: () =>
          setTables(shown ? tables.filter((item) => item !== widget.id) : [...tables, widget.id]),
      })
    }
    if (builds) {
      const edit = () => setEditing({ ...toConfig(widget), id: widget.id })
      actions.push({ icon: 'pencil', label: t('dash.edit'), onClick: edit })
      if (index > 0) {
        const back = () => move(widget, index - 1)
        actions.push({ icon: 'chevronUp', label: t('dash.earlier'), onClick: back })
      }
      if (index < (items?.length ?? 0) - 1) {
        const on = () => move(widget, index + 1)
        actions.push({ icon: 'chevronDown', label: t('dash.later'), onClick: on })
      }
      const drop = () => remove(widget)
      actions.push({ icon: 'trash', label: t('dash.delete'), danger: true, onClick: drop })
    }
    return { label: widget.name, actions }
  }
  const { area, menu, openAt } = useContextMenu({
    moreLabel: t('common.more'),
    mouseOnly: true,
    build: (target) => menuOf(target.closest<HTMLElement>('[data-widget]')?.dataset.widget),
  })

  const alone = aloneIn(items ?? [])
  const [firstTable] = base.tables
  const add = firstTable && builds ? () => setEditing(blankWidget(firstTable.id)) : undefined
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <MainHeader
          title={t('dash.title')}
          look={tableLook(base, 'folder')}
          above={base.name}
          onBack={onBack}
        >
          {Boolean(items?.length) && (
            <Select
              compact
              label={t('dash.period')}
              options={PERIODS.map((value) => ({ value, label: t(`dash.period.${value}`) }))}
              value={period}
              onChange={(next) => {
                localStorage.setItem(PERIOD, next)
                setPeriod(next)
              }}
            />
          )}
          {add &&
            (compact ? (
              <IconButton
                filled
                icon="plus"
                label={t('dash.add')}
                onClick={add}
                className="size-10"
              />
            ) : (
              <Button onClick={add}>{t('dash.add')}</Button>
            ))}
        </MainHeader>
        {items?.length === 0 ? (
          <Empty base={base} builds={builds} onBuilt={put} />
        ) : items ? (
          <div
            {...area}
            className="@container min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-8 max-[599px]:px-3"
          >
            <div className="mx-auto grid max-w-350 grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4">
              {items.map((widget) => (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  period={period}
                  stamp={stamp}
                  asTable={tables.includes(widget.id)}
                  alone={alone.has(widget.id)}
                  onMore={(button) => openAt(button, menuOf(widget.id))}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid flex-1 place-items-center text-accent">
            {error ? (
              <p className="text-danger">{describeError(t, error)}</p>
            ) : (
              <Spinner size={32} />
            )}
          </div>
        )}
      </div>
      {editing && (
        <WidgetPanel
          key={editing.id ?? 'new'}
          base={base}
          start={editing}
          period={period}
          onClose={() => setEditing(undefined)}
          onSaved={(widget) => {
            const known = items?.some(({ id }) => id === widget.id)
            put(
              known
                ? (items ?? []).map((item) => (item.id === widget.id ? widget : item))
                : [...(items ?? []), widget],
            )
            setEditing(undefined)
          }}
        />
      )}
      {menu}
    </div>
  )
}
