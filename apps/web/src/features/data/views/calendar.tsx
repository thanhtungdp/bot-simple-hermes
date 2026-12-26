import { cellText, dataApi, groupFields, localToday } from '@simple/chat-core'
import type { Field, TableRecord } from '@simple/contracts'
import { formatDate, formatNumber } from '@simple/contracts/table-values'
import { Button, cx, IconButton, PopupButton, Spinner } from '@simple/ui-web'
import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../../app/locale'
import { choiceStyle } from '../choice-chip'
import { useNameOf } from '../use-data'
import { daysOf, shiftMonth } from './month'
import { between, useMonth } from './use-month'
import { isRecordDrag, readDrop, startDrag, type ViewProps } from './view-props'

/** Mỗi ngày hiện vài dòng, phần còn lại mở ra khi bấm. */
const PER_DAY = 3

function Entry(props: ViewProps & { record: TableRecord; day: string }) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { table, record, day, editable, openedId, pathOf } = props
  const [primary] = table.fields
  const title = primary && cellText(primary, record.fields[primary.id], nameOf, locale)
  const status = table.fields.find(({ type }) => type === 'select')
  const choice = status?.choices.find(({ id }) => id === record.fields[status.id])
  return (
    <Link
      to={pathOf(record.id)}
      data-record={record.id}
      title={title}
      draggable={editable}
      onDragStart={(event) => startDrag(event, record, day)}
      style={choice && choiceStyle(choice.color)}
      className={cx(
        'block shrink-0 truncate rounded-lg px-2 py-0.5 text-[13px] leading-5 font-medium max-sm:px-1 max-sm:text-[11px]',
        !choice && 'bg-secondary',
        record.id === openedId && 'outline-2 outline-accent',
      )}
    >
      {title || t('data.unnamed')}
    </Link>
  )
}

/** Mọi dòng của một ngày. Ngày quá đông thì hỏi riêng máy chủ. */
function DayList(props: ViewProps & { by: string; day: string }) {
  const { query, table, by, day } = props
  const [items, setItems] = useState<TableRecord[]>()
  useEffect(() => {
    const { filter, sorts, search } = query
    dataApi
      .query({
        tableId: table.id,
        filter,
        sorts,
        search: search || undefined,
        also: between(by, day, day),
        today: localToday(),
        limit: 200,
      })
      .then(
        (page) => setItems(page.items),
        () => setItems([]),
      )
  }, [query, table.id, by, day])
  if (!items) return <Spinner />
  return items.map((record) => <Entry key={record.id} {...props} record={record} />)
}

function Day(props: ViewProps & { by: string; day: string; inside: boolean; children: ReactNode }) {
  const { t } = useLocale()
  const { by, day, inside, editable, onAdd } = props
  const today = day === localToday()
  return (
    <>
      <div className="flex h-8 shrink-0 items-center justify-between">
        <span
          className={cx(
            'grid h-7 min-w-7 place-items-center rounded-full px-1 text-[13px] font-semibold tabular-nums',
            today ? 'bg-accent text-on-accent' : !inside && 'text-muted opacity-60',
          )}
        >
          {Number(day.slice(8))}
        </span>
        {editable && (
          <IconButton
            icon="plus"
            label={t('data.addOn', { date: formatDate(day) })}
            onClick={() => onAdd({ [by]: day })}
            className="size-8 text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
          />
        )}
      </div>
      {props.children}
    </>
  )
}

function Month(given: ViewProps & { by: Field }) {
  const props = { ...given, editable: given.editable && !given.by.locked }
  const { t, locale } = useLocale()
  const { table, rows, query, by, editable } = props
  const [month, setMonth] = useState(() => localToday().slice(0, 7))
  const [over, setOver] = useState<string>()
  const all = daysOf(month)
  const range = { from: all[0] ?? '', to: all.at(-1) ?? '' }
  const { days, move, countOn } = useMonth({ table, query, by: by.id, ...range })
  const label = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      ...options,
      timeZone: 'UTC',
    })
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 px-5 pb-2">
        <h2 className="mr-auto text-lg font-bold whitespace-nowrap first-letter:uppercase max-sm:text-base">
          {label(`${month}-01`, { month: 'long', year: 'numeric' })}
        </h2>
        <Button
          variant="quiet"
          className="whitespace-nowrap max-sm:px-2"
          onClick={() => setMonth(localToday().slice(0, 7))}
        >
          {t('data.thisMonth')}
        </Button>
        <IconButton
          icon="back"
          label={t('data.prevMonth')}
          onClick={() => setMonth(shiftMonth(month, -1))}
        />
        <IconButton
          icon="next"
          label={t('data.nextMonth')}
          onClick={() => setMonth(shiftMonth(month, 1))}
        />
      </div>
      <div className="grid grid-cols-7 border-b border-line">
        {all.slice(0, 7).map((day) => (
          <span key={day} className="py-1.5 text-center text-[13px] font-semibold text-muted">
            {label(day, { weekday: 'short' })}
          </span>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-[minmax(144px,1fr)] grid-cols-7 overflow-y-auto">
        {all.map((day) => {
          const found = days.get(day) ?? []
          const more = countOn(day) - Math.min(found.length, PER_DAY)
          return (
            <section
              key={day}
              aria-label={formatDate(day)}
              onDragOver={(event) => {
                if (!editable || !isRecordDrag(event)) return
                event.preventDefault()
                setOver(day)
              }}
              onDragLeave={() => setOver(undefined)}
              onDrop={(event) => {
                setOver(undefined)
                const dropped = readDrop(event)
                if (!dropped) return
                event.preventDefault()
                const { record, from } = dropped
                if (from !== day) void move(record, day, () => rows.edit(record, { [by.id]: day }))
              }}
              className={cx(
                'group flex min-w-0 flex-col gap-1 border-r border-b border-line px-1 pb-1.5 nth-[7n]:border-r-0',
                day === over && 'bg-hover',
              )}
            >
              <Day {...props} by={by.id} day={day} inside={day.startsWith(month)}>
                {found.slice(0, PER_DAY).map((record) => (
                  <Entry key={record.id} {...props} record={record} day={day} />
                ))}
                {more > 0 && (
                  <PopupButton
                    label={formatDate(day)}
                    className="flex w-72 flex-col gap-1.5 p-3"
                    trigger={
                      <button
                        type="button"
                        className="min-h-6 shrink-0 truncate rounded-lg px-1 text-left text-[13px] font-semibold text-muted hover:bg-hover max-sm:text-[11px]"
                      >
                        {t('data.moreCards', { count: formatNumber(more, locale) })}
                      </button>
                    }
                  >
                    {() => (
                      <>
                        <h3 className="font-semibold">{formatDate(day)}</h3>
                        <DayList {...props} by={by.id} day={day} />
                      </>
                    )}
                  </PopupButton>
                )}
              </Day>
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** Các dòng xếp theo một cột ngày. Kéo sang ngày khác là đổi ngày của dòng đó. */
export function Calendar(props: ViewProps) {
  const { t } = useLocale()
  const { table, config } = props
  const groups = groupFields('calendar', table.fields)
  const by = groups.find(({ id }) => id === config.by) ?? groups[0]
  if (!by) return <p className="px-5 py-10 text-center text-muted">{t('data.needs.calendar')}</p>
  return <Month key={by.id} {...props} by={by} />
}
