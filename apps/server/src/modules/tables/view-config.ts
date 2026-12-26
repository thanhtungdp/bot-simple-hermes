import { GROUP_TYPES, type View, type ViewConfig } from '@simple/contracts'
import { AppError } from '../../kernel/errors'
import type { StoredField } from './columns'
import { EMPTY_VIEW, findField } from './tables.repo'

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

/** Lưu theo mã cột, để đổi tên cột không làm hỏng cách xem. Cột đã xóa thì bỏ khỏi cách xem. */
export function viewConfig(
  type: View['type'],
  config: Partial<ViewConfig>,
  fields: StoredField[],
  saved: ViewConfig = EMPTY_VIEW,
): ViewConfig {
  const idOf = (ref: string) => findField(fields, ref).id
  const { filter, sorts } = config
  const kept = fields.find(({ id }) => id === saved.by)?.id
  return {
    ...saved,
    ...config,
    ...(filter && {
      filter: {
        ...filter,
        conditions: filter.conditions.map((item) => ({ ...item, field: idOf(item.field) })),
      },
    }),
    ...(sorts && { sorts: sorts.map((item) => ({ ...item, field: idOf(item.field) })) }),
    by: groupField(type, config.by ?? kept, fields),
  }
}
