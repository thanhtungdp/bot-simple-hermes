import { GROUP_TYPES, type Sort, type View, type ViewConfig } from '@simple/contracts'
import { AppError } from '../../kernel/errors'
import type { StoredField } from './columns'
import { EMPTY_VIEW, findField, type LoadedTable } from './tables.repo'

const NEEDS = {
  kanban: 'Kanban cần một cột chọn một hoặc cột người',
  calendar: 'Lịch cần một cột ngày',
}

/** Cột chia nhóm của Kanban, cột ngày của Lịch. Không nói rõ thì lấy cột hợp đầu tiên. */
function groupField(type: View['type'], by: string | null | undefined, fields: StoredField[]) {
  if (type !== 'kanban' && type !== 'calendar') return null
  const fits = (field: StoredField) => GROUP_TYPES[type].includes(field.type)
  const field = by ? findField(fields, by) : fields.find(fits)
  if (!field || !fits(field)) throw new AppError('bad_request', NEEDS[type])
  return field.id
}

type Seen = Pick<LoadedTable, 'fields' | 'all'>

/** Các cột đang bị che với người gọi. */
const unseenOf = ({ fields, all }: Seen) =>
  new Set(all.filter((field) => !fields.includes(field)).map(({ id }) => id))

/** Bỏ khỏi cách xem mọi chỗ nhắc tới cột bị che. Kanban chia theo cột bị che thì hiện thành lưới. */
export function viewFor(table: Seen, view: View): View {
  const unseen = unseenOf(table)
  if (unseen.size === 0) return view
  const { filter, sorts, groups, hidden, widths, by } = view.config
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
  const kept = all.find(({ id }) => id === saved.by)?.id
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
    by: groupField(type, config.by ?? kept, config.by ? fields : all),
  }
}
