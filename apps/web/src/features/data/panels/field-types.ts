import type { FieldType } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'

export const typeLabel = (type: FieldType) => `data.type.${type}` as MessageKey

/** Loại dùng làm cột tên của dòng được. */
export const PRIMARY_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'phone']
