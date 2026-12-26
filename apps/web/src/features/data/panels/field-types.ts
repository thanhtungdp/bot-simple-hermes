import type { Field, FieldType, ViewType } from '@simple/contracts'
import { GROUP_TYPES } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import type { IconName } from '@simple/ui-web'

export const typeLabel = (type: FieldType) => `data.type.${type}` as MessageKey

export const TYPE_ICONS: Record<FieldType, IconName> = {
  text: 'text',
  number: 'number',
  money: 'money',
  select: 'tag',
  person: 'user',
  date: 'calendar',
  link: 'link',
  check: 'checkbox',
  phone: 'phone',
}

/** Một cột trong ô chọn cột. */
export const fieldOption = ({ id, name, type }: Field) => ({
  value: id,
  label: name,
  icon: TYPE_ICONS[type],
})

/** Icon và màu của từng kiểu xem. Màu lấy trong bảng màu lựa chọn của brand. */
export const VIEW_LOOKS: Record<ViewType, { icon: IconName; color: string }> = {
  grid: { icon: 'table', color: 'blue' },
  kanban: { icon: 'kanban', color: 'green' },
  gallery: { icon: 'gallery', color: 'purple' },
  calendar: { icon: 'calendar', color: 'red' },
}

/** Loại dùng làm cột tên của dòng được. */
export const PRIMARY_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'phone']

/** Các cột chia nhóm được cho kiểu xem này. Kiểu xem không chia nhóm thì trống. */
export const groupFields = (type: ViewType, fields: readonly Field[]) =>
  type === 'kanban' || type === 'calendar'
    ? fields.filter((field) => GROUP_TYPES[type].includes(field.type))
    : []
