import {
  byFields,
  dataApi,
  dateFieldsOf,
  describeError,
  fieldOption,
  fitWidget,
  isNumeric,
  tableLook,
  WIDGET_ICONS,
  widgetName,
} from '@simple/chat-core'
import type { Base, Period, Widget, WidgetConfig } from '@simple/contracts'
import { DATE_UNITS, WIDGET_TYPES } from '@simple/contracts/table-values'
import { Button, Select, Spinner, TextField } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { Panel } from '../panels/panel'
import { FilterRows } from '../toolbar/filter-rows'
import { useData, useDataStore } from '../use-data'
import { usePreview } from './use-widgets'
import { WidgetBody } from './widget-body'

const COUNT = 'count'
const FNS = ['sum', 'avg', 'min', 'max'] as const

export const blankWidget = (tableId: string): WidgetConfig => ({
  tableId,
  name: '',
  type: 'number',
  measure: null,
  by: null,
  dateField: null,
  unit: 'auto',
  filter: { match: 'all', conditions: [] },
  desc: true,
})

/** Thêm hoặc sửa một ô, thấy ngay kết quả ở trên cùng. */
export function WidgetPanel(props: {
  base: Base
  /** Có `id` là đang sửa ô đã lưu. */
  start: WidgetConfig & { id?: string }
  period: Period
  onSaved: (widget: Widget) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const store = useDataStore()
  const { base, period, onClose } = props
  const { id, ...start } = props.start
  const [draft, setDraft] = useState<WidgetConfig>(start)
  const table = useData((state) => state.tables[draft.tableId])
  const { busy, error, run } = useTask()
  useEffect(() => void store.refreshTable(draft.tableId), [store, draft.tableId])

  const fields = table?.fields ?? []
  const widget = table ? fitWidget(draft, fields) : draft
  const { type, measure } = widget
  const missing =
    type === 'time' && !widget.dateField
      ? 'dash.needs.time'
      : type === 'bar' && !widget.by
        ? 'dash.needs.bar'
        : undefined
  const ready = Boolean(table) && !missing
  const preview = usePreview(base.id, widget, period, ready)
  const change = (part: Partial<WidgetConfig>) => setDraft({ ...widget, ...part })
  const guess = table ? widgetName(widget, table, t) : ''

  const save = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const body = { ...widget, name: widget.name.trim() || guess }
      props.onSaved(
        id ? await dataApi.updateWidget(id, body) : await dataApi.createWidget(base.id, body),
      )
    })
  }
  return (
    <Panel over title={t(id ? 'dash.edit' : 'dash.add')} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-5">
        <section className="@container flex flex-col rounded-2xl border border-line bg-card p-4">
          <p className="mb-2 truncate text-[14px] text-muted">{widget.name || guess}</p>
          {missing ? (
            <p className="text-muted">{t(missing)}</p>
          ) : preview.error ? (
            <p className="text-danger">{describeError(t, preview.error)}</p>
          ) : preview.data && preview.for ? (
            <WidgetBody widget={preview.for} data={preview.data} />
          ) : (
            <span className="grid h-14 place-items-center text-accent">
              <Spinner />
            </span>
          )}
        </section>
        <Select
          label={t('dash.show')}
          options={WIDGET_TYPES.map((value) => ({
            value,
            label: t(`dash.type.${value}`),
            icon: WIDGET_ICONS[value],
          }))}
          value={type}
          onChange={(next) => change({ type: next, by: null })}
        />
        <Select
          label={t('dash.table')}
          options={base.tables.map((item) => ({
            value: item.id,
            label: item.name,
            icon: tableLook(item).icon,
          }))}
          value={widget.tableId}
          onChange={(tableId) => change({ tableId })}
        />
        {type !== 'list' && (
          <div className="grid grid-cols-2 gap-3">
            <Select
              label={t('dash.measure')}
              options={[
                { value: COUNT, label: t('dash.count'), icon: 'listNumber' },
                ...fields.filter(isNumeric).map(fieldOption),
              ]}
              value={measure?.field ?? COUNT}
              onChange={(field) =>
                change({ measure: field === COUNT ? null : { field, fn: measure?.fn ?? 'sum' } })
              }
            />
            {measure && (
              <Select
                label={t('dash.fn')}
                options={FNS.map((value) => ({ value, label: t(`dash.fn.${value}`) }))}
                value={measure.fn}
                onChange={(fn) => change({ measure: { ...measure, fn } })}
              />
            )}
          </div>
        )}
        {(type === 'bar' || type === 'list') && widget.by && (
          <Select
            label={t(type === 'bar' ? 'dash.groupBy' : 'dash.orderBy')}
            options={byFields(type, fields).map(fieldOption)}
            value={widget.by}
            onChange={(by) => change({ by })}
          />
        )}
        {type === 'list' && (
          <Select
            label={t('dash.order')}
            options={[
              { value: 'desc', label: t('dash.order.desc') },
              { value: 'asc', label: t('dash.order.asc') },
            ]}
            value={widget.desc ? 'desc' : 'asc'}
            onChange={(order) => change({ desc: order === 'desc' })}
          />
        )}
        {dateFieldsOf(fields).length > 0 && (
          <Select
            label={t('dash.dateField')}
            options={[
              ...(type === 'time' ? [] : [{ value: '', label: t('dash.noDate') }]),
              ...dateFieldsOf(fields).map(fieldOption),
            ]}
            value={widget.dateField ?? ''}
            onChange={(dateField) => change({ dateField: dateField || null })}
          />
        )}
        {type === 'time' && (
          <Select
            label={t('dash.unit')}
            options={(['auto', ...DATE_UNITS] as const).map((value) => ({
              value,
              label: t(`dash.unit.${value}`),
            }))}
            value={widget.unit}
            onChange={(unit) => change({ unit })}
          />
        )}
        {table && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold">{t('dash.only')}</h3>
            <FilterRows
              key={table.id}
              fields={fields}
              filter={widget.filter}
              viewed
              onChange={(filter) => change({ filter })}
              empty={t('automation.everyRow')}
            />
          </section>
        )}
        <TextField
          label={t('dash.name')}
          value={widget.name}
          placeholder={guess}
          onChange={(name) => change({ name })}
          maxLength={80}
        />
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        <Button type="submit" className="self-start" loading={busy} disabled={!ready}>
          {t('common.save')}
        </Button>
      </form>
    </Panel>
  )
}
