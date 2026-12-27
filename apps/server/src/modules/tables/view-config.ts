import { GROUP_TYPES, isBuilt, type Sort, type View, type ViewConfig } from '@simple/contracts'
import { AppError } from '../../kernel/errors'
import type { StoredField } from './columns'
import { EMPTY_VIEW, findField, type LoadedTable } from './tables.repo'

const NEEDS = {
  kanban: 'Kanban cần một cột chọn một hoặc cột người',
  calendar: 'Lịch cần một cột ngày',
  gantt: 'Gantt cần một cột ngày',
  map: 'Bản đồ cần một cột vị trí',
}

/** Cột mà kiểu xem dựng quanh. Không nói rõ thì lấy cột hợp đầu tiên. */
function groupField(type: View['type'], by: string | null | undefined, fields: StoredField[]) {
  if (!isBuilt(type)) return null
  const fits = (field: StoredField) => GROUP_TYPES[type].includes(field.type)
  const field = by ? findField(fields, by) : fields.find(fits)
  if (!field || !fits(field)) throw new AppError('bad_request', NEEDS[type])
  return field.id
}

/** Ngày kết thúc của Gantt và cột tô màu. Không nói gì thì tự chọn, `null` là cố ý bỏ trống. */
function extraFields(
  type: View['type'],
  { by, until, tint }: Pick<ViewConfig, 'by' | 'until' | 'tint'>,
  fields: StoredField[],
): Pick<ViewConfig, 'until' | 'tint'> {
  if (type !== 'gantt' && type !== 'map') return {}
  const pick = (ref: string | null | undefined, kind: 'date' | 'select', problem: string) => {
    if (ref === null) return null
    const fits = (field: StoredField) => field.type === kind && field.id !== by
    const known = ref ? findField(fields, ref) : undefined
    if (known && known.type !== kind) throw new AppError('bad_request', problem)
    return (known ?? fields.find(fits))?.id ?? null
  }
  return {
    ...(type === 'gantt' && { until: pick(until, 'date', 'Ngày kết thúc phải là một cột ngày') }),
    tint: pick(tint, 'select', 'Chỉ tô màu được theo cột chọn một'),
  }
}

type Seen = Pick<LoadedTable, 'fields' | 'all'>

/** Các cột đang bị che với người gọi. */
const unseenOf = ({ fields, all }: Seen) =>
  new Set(all.filter((field) => !fields.includes(field)).map(({ id }) => id))

/** Bỏ khỏi cách xem mọi chỗ nhắc tới cột bị che. Kanban chia theo cột bị che thì hiện thành lưới. */
export function viewFor(table: Seen, view: View): View {
  const unseen = unseenOf(table)
  if (unseen.size === 0) return view
  const { filter, sorts, groups, hidden, widths, by, until, tint } = view.config
  const seen = ({ field }: { field: string }) => !unseen.has(field)
  const lost = by ? unseen.has(by) : false
  return {
    ...view,
    type: lost ? 'grid' : view.type,
    config: {
      filter: { ...filter, conditions: filter.conditions.filter(seen) },
      sorts: sorts.filter(seen),
      ...(groups && { groups: groups.filter(seen) }),
      hidden: hidden.filter((id) => !unseen.has(id)),
      widths: Object.fromEntries(Object.entries(widths).filter(([id]) => !unseen.has(id))),
      by: lost ? null : by,
      ...(until !== undefined && { until: until && unseen.has(until) ? null : until }),
      ...(tint !== undefined && { tint: tint && unseen.has(tint) ? null : tint }),
    },
  }
}

/** Người không thấy hết cột mà sửa cách xem chung thì phần họ không thấy vẫn giữ như cũ. */
export function keepUnseen(table: Seen, saved: ViewConfig, next: ViewConfig): ViewConfig {
  const unseen = unseenOf(table)
  if (unseen.size === 0) return next
  const kept = <T extends { field: string }>(items: readonly T[]) =>
    items.filter(({ field }) => unseen.has(field))
  const both = (mine: readonly Sort[] = [], theirs: readonly Sort[] = []) =>
    [...mine.filter(({ field }) => !unseen.has(field)), ...kept(theirs)].slice(0, 3)
  const ours = (ids: readonly string[]) => ids.filter((id) => !unseen.has(id))
  const widths = Object.entries(saved.widths).filter(([id]) => unseen.has(id))
  const hiddenOf = (id: string | null | undefined, own: string | null | undefined) =>
    !own && id && unseen.has(id) ? id : own
  return {
    ...next,
    filter: {
      ...next.filter,
      conditions: [
        ...next.filter.conditions.filter(({ field }) => !unseen.has(field)),
        ...kept(saved.filter.conditions),
      ],
    },
    sorts: both(next.sorts, saved.sorts),
    groups: both(next.groups, saved.groups),
    hidden: [...ours(next.hidden), ...saved.hidden.filter((id) => unseen.has(id))],
    widths: { ...next.widths, ...Object.fromEntries(widths) },
    until: hiddenOf(saved.until, next.until),
    tint: hiddenOf(saved.tint, next.tint),
  }
}

/** Lưu theo mã cột, để đổi tên cột không làm hỏng cách xem. Cột đã xóa thì bỏ khỏi cách xem. */
export function viewConfig(
  type: View['type'],
  config: Partial<ViewConfig>,
  fields: StoredField[],
  saved: ViewConfig = EMPTY_VIEW,
  all: StoredField[] = fields,
): ViewConfig {
  const idOf = (ref: string) => findField(fields, ref).id
  const { filter, sorts, groups } = config
  const live = (id: string | null | undefined) =>
    id ? all.find((field) => field.id === id)?.id : id
  const by = groupField(type, config.by ?? live(saved.by), config.by ? fields : all)
  const extra = {
    by,
    until: config.until === undefined ? live(saved.until) : config.until,
    tint: config.tint === undefined ? live(saved.tint) : config.tint,
  }
  return {
    ...saved,
    ...config,
    ...(filter && {
      filter: {
        ...filter,
        conditions: filter.conditions.map((item) => ({ ...item, field: idOf(item.field) })),
      },
    }),
    ...(groups && { groups: groups.map((item) => ({ ...item, field: idOf(item.field) })) }),
    ...(sorts && { sorts: sorts.map((item) => ({ ...item, field: idOf(item.field) })) }),
    by,
    ...extraFields(type, extra, all),
  }
}
