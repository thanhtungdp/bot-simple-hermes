import { type FieldType, kindOf, type Widget, type WidgetConfig } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { AppError } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import type { Principal } from '../../kernel/principal'
import { findField, type LoadedTable, loadTable, type StoredField } from '../tables'

export const GROUPS: readonly FieldType[] = ['select', 'person', 'link', 'check']
const NUMBERS: readonly FieldType[] = ['number', 'money']
const JOINED: readonly FieldType[] = ['link', 'file', 'image', 'images']

const bad = (message: string) => new AppError('bad_request', message)

function pick(
  fields: readonly StoredField[],
  ref: string,
  fits: (kind: FieldType) => boolean,
  need: string,
) {
  const field = findField(fields, ref)
  if (!fits(kindOf(field))) throw bad(`Cột ${field.name} không dùng được: ${need}`)
  return field.id
}

/** Kiểm tra và lưu theo mã cột, để đổi tên cột không làm hỏng. Phần loại ô này không dùng thì bỏ. */
export function readWidget({ fields }: LoadedTable, input: WidgetConfig): WidgetConfig {
  const { type, measure, by, dateField, filter } = input
  if (type === 'time' && !dateField) throw bad('Biểu đồ theo thời gian cần một cột ngày')
  if (type === 'bar' && !by) throw bad('Biểu đồ so sánh cần một cột để chia nhóm')
  if (type === 'list' && !by) throw bad('Danh sách cần một cột để xếp thứ tự')
  const groups = (kind: FieldType) =>
    type === 'bar' ? GROUPS.includes(kind) : !JOINED.includes(kind)
  return {
    ...input,
    measure:
      type === 'list' || !measure
        ? null
        : {
            fn: measure.fn,
            field: pick(fields, measure.field, (kind) => NUMBERS.includes(kind), 'cần cột số'),
          },
    by:
      by && (type === 'bar' || type === 'list')
        ? pick(fields, by, groups, 'cần cột chọn một, người, liên kết hoặc đánh dấu')
        : null,
    dateField: dateField && pick(fields, dateField, (kind) => kind === 'date', 'cần cột ngày'),
    unit: type === 'time' ? input.unit : 'auto',
    filter: {
      ...filter,
      conditions: filter.conditions.map((item) => ({
        ...item,
        field: findField(fields, item.field).id,
      })),
    },
  }
}

/** Mở bảng của ô. Bảng phải nằm trong đúng bộ dữ liệu, để quyền xem ô luôn là quyền xem bộ. */
export async function openSource(tx: Tx, principal: Principal, baseId: string, tableId: string) {
  const table = await loadTable(tx, principal, tableId)
  if (table.baseId !== baseId) throw bad('Bảng phải nằm trong cùng bộ dữ liệu')
  return table
}

const usedBy = ({ measure, by, dateField, filter }: WidgetConfig) =>
  [measure?.field, by, dateField, ...filter.conditions.map(({ field }) => field)].flatMap(
    (ref) => ref ?? [],
  )

/** Bỏ ô của bảng bị che, và ô tính từ cột bị che: chỉ cái tên của ô cũng nói lên điều đang giấu. */
export async function seenWidgets({ tx, principal }: OperationContext, items: readonly Widget[]) {
  const unseen = new Map<string, Set<string> | undefined>()
  for (const tableId of new Set(items.map((item) => item.tableId))) {
    const table = await loadTable(tx, principal, tableId).catch((error) => {
      if (error instanceof AppError && error.code === 'not_found') return undefined
      throw error
    })
    const hidden = table?.all.filter((field) => !table.fields.includes(field))
    unseen.set(tableId, hidden && new Set(hidden.map(({ id }) => id)))
  }
  return items.filter((item) => {
    const hidden = unseen.get(item.tableId)
    return hidden && !usedBy(item).some((id) => hidden.has(id))
  })
}

/** Cột mà ô dùng đã bị xóa thì nói rõ, thay vì ra một con số sai. */
export function assertAlive({ fields }: LoadedTable, widget: WidgetConfig) {
  if (usedBy(widget).some((ref) => !fields.some(({ id }) => id === ref))) {
    throw bad('Cột mà ô này dùng đã bị xóa. Hãy sửa lại ô')
  }
}
