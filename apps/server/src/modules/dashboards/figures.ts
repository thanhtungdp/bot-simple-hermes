import {
  type Condition,
  kindOf,
  type Period,
  type RecordSummaryQuery,
  type WidgetConfig,
  type WidgetData,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import type { Principal } from '../../kernel/principal'
import { findPage, summarize } from '../records'
import type { LoadedTable } from '../tables'
import { addDays, bucketOf, bucketsOf, type Range, rangeOf, unitOf } from './period'

const TOP = 8
const YEAR = 366

const localToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format()

const within = (field: string | null, range: Range | null | undefined): Condition[] =>
  field && range
    ? [
        { field, op: 'gte', value: range.from },
        { field, op: 'lte', value: range.to },
      ]
    : []

/** Tính một ô của trang tổng quan bằng quyền của người đang xem. */
export async function figuresOf(
  tx: Tx,
  principal: Principal,
  table: LoadedTable,
  widget: WidgetConfig,
  { period, today = localToday() }: { period: Period; today?: string | undefined },
): Promise<WidgetData> {
  const { type, measure, by, dateField, filter } = widget
  const range = dateField ? rangeOf(period, today) : null
  const fieldOf = (id: string | null | undefined) => table.fields.find((item) => item.id === id)
  const kind = (id: string | null | undefined) => {
    const field = fieldOf(id)
    return field && kindOf(field)
  }
  const shown = fieldOf(type === 'list' ? by : measure?.field)
  const scope = (also: Condition[]): RecordSummaryQuery => ({
    tableId: table.id,
    filter,
    also,
    today,
    measures: measure ? [measure] : [],
  })
  const main = within(dateField, range?.now)
  const amount = ({ count, values }: { count: number; values: (number | null)[] }) =>
    measure ? (values[0] ?? null) : count
  const data: WidgetData = {
    from: range?.now.from ?? null,
    to: range?.now.to ?? null,
    money: shown !== undefined && kindOf(shown) === 'money',
    currency: shown?.currency ?? null,
    value: null,
    previous: null,
    unit: null,
    points: [],
    rest: 0,
    rows: [],
  }

  if (type === 'list' && by) {
    const has: Condition = { field: by, op: 'notEmpty' }
    const also = kind(by) === 'check' ? main : [...main, has]
    const { total } = await summarize(tx, principal, scope(also))
    const { items } = await findPage(tx, principal, {
      tableId: table.id,
      filter,
      also,
      today,
      sorts: [{ field: by, desc: widget.desc }],
      fields: [table.primary.id, by],
      limit: TOP,
      format: 'names',
    })
    const nameOf = (id: string) => table.fields.find((item) => item.id === id)?.name ?? ''
    return {
      ...data,
      value: total.count,
      rows: items.map(({ id, fields }) => ({
        id,
        title: String(fields[table.primary.name] ?? ''),
        value: fields[nameOf(by)] ?? null,
      })),
    }
  }

  if (type === 'bar' && by) {
    const { total, groups } = await summarize(tx, principal, {
      ...scope(main),
      groupBy: by,
      order: measure ? 'value' : 'count',
      top: TOP,
    })
    const counted = groups.reduce((sum, { count }) => sum + count, 0)
    return {
      ...data,
      value: amount(total),
      points: groups.map((group) => ({ ...group, value: amount(group) })),
      // Một dòng nối tới nhiều nhóm được đếm nhiều lần, nên phần còn lại không tính được.
      rest: kind(by) === 'link' ? 0 : Math.max(0, total.count - counted),
    }
  }

  if (type === 'time' && dateField) {
    const unit = unitOf(widget.unit, range?.now ?? null)
    // Xem mọi thời gian thì bỏ các ngày gõ nhầm tận năm 2205, để biểu đồ không bị kéo dài.
    const horizon: Condition = { field: dateField, op: 'lte', value: addDays(today, YEAR) }
    const { total, groups } = await summarize(tx, principal, {
      ...scope(range ? main : [horizon]),
      groupBy: dateField,
      unit,
      order: 'key',
    })
    const byKey = new Map(groups.map((group) => [group.key, group]))
    const keys = groups.flatMap(({ key }) => key ?? [])
    const [last = bucketOf(today, unit)] = keys
    const span = range?.now ?? { from: keys.at(-1) ?? last, to: last }
    return {
      ...data,
      value: amount(total),
      unit,
      points: bucketsOf(span, unit).map((key) => {
        const group = byKey.get(key)
        // Khoảng không có dòng nào: tổng là 0, còn trung bình hay lớn nhất thì không có.
        const empty = !measure || measure.fn === 'sum' ? 0 : null
        return {
          key,
          label: key,
          value: group ? (amount(group) ?? empty) : empty,
          count: group?.count ?? 0,
        }
      }),
    }
  }

  const { total } = await summarize(tx, principal, scope(main))
  const before = range && (await summarize(tx, principal, scope(within(dateField, range.before))))
  return { ...data, value: amount(total), previous: before ? amount(before.total) : null }
}
