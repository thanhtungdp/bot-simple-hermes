import { ganttFields, isComplete, isGroupable, type RowsQuery } from '@simple/chat-core'
import type { CellInput, Sort, Table, View, ViewConfig } from '@simple/contracts'
import { isFixed, kindOf } from '@simple/contracts/table-values'
import { useMemo } from 'react'

/** Trên bảng lớn, cộng một công thức đi qua bảng khác phải tính lại từng dòng nên bỏ qua. */
const MAX_JOINED_SUM = 200_000
const measuresOf = ({ fields, count }: Table) =>
  fields
    .filter((field) => kindOf(field) === 'money')
    .filter(({ formula }) => !formula?.tables.length || count <= MAX_JOINED_SUM)
    .map(({ id }) => id)

/** Câu hỏi gửi đi từ cách xem đang mở và chữ đang tìm. */
export function useTableQuery(props: {
  table: Table
  view: View
  config: ViewConfig
  search: string
}): RowsQuery {
  const { table, view, config, search } = props
  return useMemo(() => {
    const fieldOf = (id: string) => table.fields.find((field) => field.id === id)
    const { filter, sorts, groups = [] } = config
    const grouped = groups.filter(({ field }) => {
      const found = view.type === 'grid' && fieldOf(field)
      return found && isGroupable(found)
    })
    const rest = sorts.filter(
      ({ field }) => fieldOf(field) && !grouped.some((group) => group.field === field),
    )
    const startId = view.type === 'gantt' ? ganttFields(table.fields, config)?.start.id : undefined
    return {
      filter: {
        ...filter,
        conditions: filter.conditions.filter((item) => fieldOf(item.field) && isComplete(item)),
      },
      // Gantt chưa chọn cách xếp thì việc bắt đầu trước đứng trước, như bậc thang.
      sorts:
        rest.length > 0 || !startId ? [...grouped, ...rest] : [{ field: startId, desc: false }],
      search,
      measures: measuresOf(table),
      ...(grouped.length > 0 && { groups: grouped }),
    }
  }, [table, view.type, config.filter, config.sorts, config.groups, config.by, search])
}

/** Dòng thêm vào một nhóm thì điền sẵn giá trị của nhóm đó. */
export function groupValues(
  { fields }: Table,
  groups: readonly Sort[],
  keys: readonly (string | null)[],
): Record<string, CellInput> {
  const values: Record<string, CellInput> = {}
  for (const [level, key] of keys.entries()) {
    const field = fields.find(({ id }) => id === groups[level]?.field)
    if (!field || key === null || isFixed(field)) continue
    values[field.id] = field.type === 'check' ? key === 'true' : key
  }
  return values
}
