import type { FieldType, Filter, Look, Sort, ViewType } from '@simple/contracts'

/** Mỗi chữ viết cả hai thứ tiếng: `Khách hàng|Customers`. Không có dấu gạch thì dùng chung. */
export type Words = string

/** Ô ngày là số ngày tính từ hôm nay, để ví dụ lúc nào cũng còn mới. `ME` là người tạo. */
export const ME = Symbol('người tạo')
export type Sample = string | number | boolean | null | typeof ME | string[]

export interface TemplateField {
  name: Words
  type: FieldType
  /** Lựa chọn có dấu `✓` ở đầu nghĩa là việc đã xong. */
  choices?: Words[]
  /** Tên bảng được liên kết, phải đứng trước trong mẫu. */
  to?: Words
  due?: boolean
}

export interface TemplateView {
  name: Words
  type: ViewType
  by?: Words
  filter?: Filter['conditions']
  sorts?: Sort[]
}

export interface TemplateTable {
  name: Words
  fields: TemplateField[]
  views?: TemplateView[]
  /** Giá trị theo đúng thứ tự cột. */
  rows: Sample[][]
}

/** Cột công thức, thêm sau khi có đủ các bảng vì công thức thường đi qua bảng khác. */
export interface TemplateFormula {
  table: Words
  name: Words
  /** Viết đủ hai thứ tiếng như mọi chữ khác. */
  formula: Words
}

export interface Template {
  id: string
  name: Words
  description: Words
  look: Look
  tables: TemplateTable[]
  formulas?: TemplateFormula[]
}

export const text = (name: Words): TemplateField => ({ name, type: 'text' })
export const phone = (name: Words): TemplateField => ({ name, type: 'phone' })
export const money = (name: Words): TemplateField => ({ name, type: 'money' })
export const number = (name: Words): TemplateField => ({ name, type: 'number' })
export const check = (name: Words): TemplateField => ({ name, type: 'check' })
export const person = (name: Words): TemplateField => ({ name, type: 'person' })
export const date = (name: Words): TemplateField => ({ name, type: 'date' })
export const due = (name: Words): TemplateField => ({ name, type: 'date', due: true })
export const link = (name: Words, to: Words): TemplateField => ({ name, type: 'link', to })
export const select = (name: Words, ...choices: Words[]): TemplateField => ({
  name,
  type: 'select',
  choices,
})

export const kanban = (name: Words, by: Words): TemplateView => ({ name, type: 'kanban', by })
export const calendar = (name: Words, by: Words): TemplateView => ({ name, type: 'calendar', by })
export const gallery = (name: Words): TemplateView => ({ name, type: 'gallery' })
/** Chỉ hiện việc trễ hạn theo một cột ngày. */
export const late = (name: Words, field: Words): TemplateView => ({
  name,
  type: 'grid',
  filter: [{ field, op: 'overdue' }],
})
