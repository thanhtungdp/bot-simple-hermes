import type { Condition, Field, FieldType, FilterOp } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'

const BLANK = ['empty', 'notEmpty'] as const
const ORDER = ['is', 'gt', 'gte', 'lt', 'lte', ...BLANK] as const

/** Các phép lọc hiện cho từng loại cột, phép hay dùng đứng đầu. */
export const OPS: Record<FieldType, readonly FilterOp[]> = {
  text: ['contains', 'notContains', 'is', ...BLANK],
  phone: ['contains', 'is', ...BLANK],
  number: ORDER,
  money: ORDER,
  date: ['overdue', 'today', 'next7', 'thisMonth', 'is', 'lt', 'gt', ...BLANK],
  select: ['isAny', 'isNone', ...BLANK],
  person: ['isAny', 'isNone', ...BLANK],
  link: ['isAny', ...BLANK],
  check: ['is'],
  file: ['notEmpty', 'empty'],
  image: ['notEmpty', 'empty'],
  images: ['notEmpty', 'empty'],
  auto: ['is', 'gt', 'gte', 'lt', 'lte'],
}

const DATE_LABELS: Partial<Record<FilterOp, MessageKey>> = {
  is: 'data.op.on',
  lt: 'data.op.before',
  gt: 'data.op.after',
}
export const opLabel = (field: Field, op: FilterOp): MessageKey =>
  (field.type === 'date' && DATE_LABELS[op]) || (`data.op.${op}` as MessageKey)

const NO_VALUE: readonly FilterOp[] = [...BLANK, 'overdue', 'today', 'next7', 'thisMonth']
export const needsValue = (op: FilterOp) => !NO_VALUE.includes(op)

/** Điều kiện vừa thêm, chưa chọn giá trị thì chưa lọc. */
export const isComplete = ({ op, value }: Condition) =>
  !needsValue(op) || (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '')

export const freshCondition = (field: Field): Condition => {
  const op = OPS[field.type][0] ?? 'notEmpty'
  return { field: field.id, op, ...(field.type === 'check' && { value: true }) }
}
