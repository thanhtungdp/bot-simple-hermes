import type { Condition, Field, FilterOp } from '@simple/contracts'
import { kindOf, type ShownType } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'

const BLANK = ['empty', 'notEmpty'] as const
const ORDER = ['is', 'gt', 'gte', 'lt', 'lte', ...BLANK] as const

/** Các phép lọc hiện cho từng loại cột, phép hay dùng đứng đầu. */
const OPS: Record<ShownType, readonly FilterOp[]> = {
  text: ['contains', 'notContains', 'is', ...BLANK],
  phone: ['contains', 'is', ...BLANK],
  number: ORDER,
  money: ORDER,
  date: ['overdue', 'today', 'next7', 'thisMonth', 'is', 'lt', 'gt', ...BLANK],
  select: ['isAny', 'isNone', ...BLANK],
  person: ['isAny', 'isNone', ...BLANK],
  link: ['isAny', ...BLANK],
  location: ['notEmpty', 'empty'],
  check: ['is'],
  file: ['notEmpty', 'empty'],
  image: ['notEmpty', 'empty'],
  images: ['notEmpty', 'empty'],
  auto: ['is', 'gt', 'gte', 'lt', 'lte'],
}
export const opsOf = (field: Field) => OPS[kindOf(field)]

const DATE_LABELS: Partial<Record<FilterOp, MessageKey>> = {
  is: 'data.op.on',
  lt: 'data.op.before',
  gt: 'data.op.after',
}
export const opLabel = (field: Field, op: FilterOp): MessageKey =>
  (kindOf(field) === 'date' && DATE_LABELS[op]) || (`data.op.${op}` as MessageKey)

const NO_VALUE: readonly FilterOp[] = [...BLANK, 'overdue', 'today', 'next7', 'thisMonth']
export const needsValue = (op: FilterOp) => !NO_VALUE.includes(op)

/** Điều kiện vừa thêm, chưa chọn giá trị thì chưa lọc. */
export const isComplete = ({ op, value }: Condition) =>
  !needsValue(op) || (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '')

export const freshCondition = (field: Field): Condition => {
  const op = opsOf(field)[0] ?? 'notEmpty'
  return { field: field.id, op, ...(kindOf(field) === 'check' && { value: true }) }
}
