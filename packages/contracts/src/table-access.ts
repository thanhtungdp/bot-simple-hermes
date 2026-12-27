import { z } from 'zod'
import { Id } from './common'
import { MAX_FIELDS } from './table-values'
import { DataLevel, Sensitivity } from './tables'

export const GrantLevel = z
  .enum(['none', 'read', 'edit'])
  .describe('none: chỉ thấy những bảng được cấp riêng')
export type GrantLevel = z.infer<typeof GrantLevel>

export const BaseAccess = z.object({
  groups: z.array(z.object({ id: Id, level: GrantLevel })).max(1_000),
  agents: z
    .array(
      z.object({
        id: Id,
        level: DataLevel,
        secret: z.boolean().default(false).describe('Được đọc cả bảng và cột gắn nhãn Mật'),
      }),
    )
    .max(200),
})
export type BaseAccess = z.infer<typeof BaseAccess>

/** Chỉ thấy những dòng có cột bằng một giá trị. */
export const RowRule = z.object({
  tableId: Id,
  fieldId: Id.describe('Cột người hoặc cột lựa chọn'),
  value: Id.nullable().describe('Mã lựa chọn. Trống với cột người: chính người đang xem'),
})
export type RowRule = z.infer<typeof RowRule>

/** Mức riêng của một nhóm ở vài bảng và cột. Không có mặt ở đây thì theo mức của bộ dữ liệu. */
export const GroupLimits = z.object({
  tables: z
    .array(z.object({ tableId: Id, level: z.enum(['none', 'read', 'edit']) }))
    .max(100)
    .describe('none: nhóm không biết là có bảng này'),
  fields: z
    .array(z.object({ fieldId: Id, level: z.enum(['none', 'read']) }))
    .max(1_000)
    .describe('none: ẩn hẳn cột, kể cả các cột công thức tính từ nó'),
})
export type GroupLimits = z.infer<typeof GroupLimits>

/** Phần không gửi lên thì giữ nhãn cũ. */
export const TableLabels = z.object({
  table: Sensitivity.optional().describe('Nhãn của cả bảng'),
  fields: z
    .array(z.object({ fieldId: Id, level: Sensitivity }))
    .max(MAX_FIELDS)
    .default([]),
})
export type TableLabels = z.input<typeof TableLabels>

/** Chia sẻ cả bộ, hoặc chỉ một bảng, cho một nhóm hay một người. */
export const Share = z.object({
  groupId: Id.optional(),
  userId: Id.optional(),
  tableId: Id.optional().describe('Trống là cả bộ dữ liệu'),
  level: z
    .enum(['none', 'some', 'read', 'edit'])
    .describe(
      'none: thôi chia sẻ. some: chỉ thấy những bảng được chia sẻ riêng, không dùng cho bảng',
    ),
})
export type Share = z.infer<typeof Share>

/** Mọi nhóm quyền, người được cấp riêng và bot, kèm mức đang được cấp. `level` trống là không thấy bộ dữ liệu. */
export const BaseSharing = z.object({
  groups: z.array(
    z.object({
      id: Id,
      name: z.string(),
      isDefault: z.boolean(),
      personId: Id.nullable().describe('Có thì đây là quyền cấp riêng cho một người'),
      level: GrantLevel.nullable(),
      rules: z.array(RowRule).describe('Bảng không có mặt ở đây thì nhóm thấy mọi dòng'),
      limits: GroupLimits,
    }),
  ),
  agents: z.array(
    z.object({
      id: Id,
      name: z.string(),
      level: DataLevel.nullable(),
      secret: z.boolean().describe('Được đọc cả bảng và cột gắn nhãn Mật'),
    }),
  ),
})
export type BaseSharing = z.infer<typeof BaseSharing>
