import type { IconName } from '@simple/brand'
import type { Field, FieldType, Sensitivity, ViewType } from '@simple/contracts'
import {
  FIELD_TYPES,
  GROUP_TYPES,
  isBuilt,
  isComputed,
  isFileType,
} from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'

/** Loại cột như người dùng thấy. `lookup` là cột công thức chỉ lấy nguyên một cột ở bảng khác. */
export type ColumnType = FieldType | 'lookup'
export const columnType = ({
  type,
  formula,
}: Pick<Field, 'type'> & Partial<Pick<Field, 'formula'>>): ColumnType =>
  formula?.lookup ? 'lookup' : type

export const typeLabel = (type: ColumnType) => `data.type.${type}` as MessageKey

export const TYPE_ICONS: Record<ColumnType, IconName> = {
  text: 'text',
  number: 'number',
  money: 'money',
  select: 'tag',
  person: 'user',
  date: 'calendar',
  link: 'link',
  check: 'checkbox',
  phone: 'phone',
  location: 'map',
  file: 'attach',
  image: 'image',
  images: 'images',
  auto: 'listNumber',
  formula: 'formula',
  lookup: 'layers',
}

type Label = Exclude<Sensitivity, 'normal'>
const LABEL_ICONS: Record<Label, IconName> = { internal: 'shield', secret: 'lock' }

/** Cách hiện nhãn nhạy cảm. Trống khi không có nhãn, hoặc máy chủ chưa có tính năng này. */
export const labelLook = ({ sensitivity }: { sensitivity?: Sensitivity }) =>
  sensitivity === 'internal' || sensitivity === 'secret'
    ? {
        icon: LABEL_ICONS[sensitivity],
        name: `data.label.${sensitivity}` as MessageKey,
        hint: `data.label.${sensitivity}Hint` as MessageKey,
      }
    : undefined

/** Một cột trong ô chọn cột. */
export const fieldOption = (field: Field) => ({
  value: field.id,
  label: field.name,
  icon: TYPE_ICONS[columnType(field)],
})

/** Icon và màu của từng kiểu xem. Màu lấy trong bảng màu lựa chọn của brand. */
export const VIEW_LOOKS: Record<ViewType, { icon: IconName; color: string }> = {
  grid: { icon: 'table', color: 'blue' },
  kanban: { icon: 'kanban', color: 'green' },
  gallery: { icon: 'gallery', color: 'purple' },
  calendar: { icon: 'calendar', color: 'red' },
  gantt: { icon: 'gantt', color: 'teal' },
  map: { icon: 'mapView', color: 'yellow' },
}

/** Loại dùng làm cột tên của dòng được. */
export const PRIMARY_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'phone', 'auto']

/** Đổi kiểu được sang những loại nào mà không phải tạo cột mới. */
export function targetsOf(type: FieldType): readonly FieldType[] {
  if (type === 'link' || type === 'file' || isComputed(type)) return [type]
  if (type === 'image') return ['image', 'images', 'file']
  if (type === 'images') return ['images', 'file']
  return FIELD_TYPES.filter((item) => item !== 'link' && !isFileType(item) && !isComputed(item))
}

/** Sắp xếp được theo cột này. */
export const isSortable = ({ type }: Pick<Field, 'type'>) =>
  type !== 'link' && type !== 'location' && !isFileType(type)

/** Các cột chia nhóm được cho kiểu xem này. Kiểu xem không chia nhóm thì trống. */
export const groupFields = (type: ViewType, fields: readonly Field[]) =>
  isBuilt(type) ? fields.filter((field) => GROUP_TYPES[type].includes(field.type)) : []
