import { z } from 'zod'
import { Id } from './common'
import { Measure } from './table-queries'
import { DATE_UNITS, PERIODS, WIDGET_TYPES } from './table-values'
import { CellValue, Filter } from './tables'

export const MAX_WIDGETS = 30
const FieldRef = z.string().min(1).max(80)

const Shape = z.object({
  tableId: Id.describe('Bảng lấy số liệu, phải nằm trong cùng bộ dữ liệu'),
  name: z.string().trim().min(1).max(80),
  type: z
    .enum(WIDGET_TYPES)
    .describe(
      'number: một con số lớn, kèm so với kỳ trước. time: biểu đồ theo thời gian, cần dateField. ' +
        'bar: so các nhóm với nhau, cần by. list: các dòng đứng đầu theo cột by',
    ),
  measure: Measure.nullable().describe(
    'Tính gì trên cột số hoặc cột tiền. Trống là đếm dòng. list không dùng',
  ),
  by: FieldRef.nullable().describe(
    'bar: cột chọn một, người, liên kết hoặc đánh dấu. list: cột để xếp thứ tự và hiện',
  ),
  dateField: FieldRef.nullable().describe(
    'Cột ngày để tính theo kỳ đang xem. Trống thì luôn tính trên mọi dòng',
  ),
  unit: z.enum(['auto', ...DATE_UNITS]).describe('time: mỗi cột là một ngày, tuần…'),
  filter: Filter,
  desc: z.boolean().describe('list: lớn nhất trước. Tắt để xem thấp nhất trước'),
})
export type WidgetConfig = z.infer<typeof Shape>

export const NewWidget = Shape.extend({
  measure: Shape.shape.measure.default(null),
  by: Shape.shape.by.default(null),
  dateField: Shape.shape.dateField.default(null),
  unit: Shape.shape.unit.default('auto'),
  filter: Filter.default({ match: 'all', conditions: [] }),
  desc: Shape.shape.desc.default(true),
})
export type NewWidget = z.input<typeof NewWidget>
/** Phần không gửi thì giữ nguyên. */
export const WidgetChange = Shape.partial()
export type WidgetChange = z.infer<typeof WidgetChange>

export const Widget = Shape.extend({
  id: Id,
  baseId: Id,
  position: z.number().int(),
})
export type Widget = z.infer<typeof Widget>

export const PeriodInput = z.object({
  period: z.enum(PERIODS).default('last30').describe('Kỳ đang xem, tính tới hôm nay'),
  today: z.iso.date().optional().describe('Ngày hôm nay ở nơi người dùng'),
})

const Amount = z.number().nullable()
export const WidgetData = z.object({
  from: z.string().nullable().describe('Kỳ đang tính. Trống là mọi thời gian'),
  to: z.string().nullable(),
  money: z.boolean().describe('Các con số là tiền'),
  currency: z.string().nullable().describe('Đơn vị khi các con số là tiền'),
  value: Amount.describe('Con số của cả kỳ. list: số dòng khớp'),
  previous: Amount.describe('Cùng con số ở kỳ ngay trước. Trống là không so được'),
  unit: z.enum(DATE_UNITS).nullable(),
  points: z
    .array(
      z.object({
        key: z.string().nullable().describe('Ngày đầu của khoảng, hoặc mã của nhóm'),
        label: z.string(),
        value: Amount,
        count: z.number().int(),
      }),
    )
    .describe('time: đủ mọi khoảng, theo thời gian. bar: lớn nhất trước'),
  rest: z.number().int().describe('bar: số dòng thuộc các nhóm không hiện'),
  rows: z.array(z.object({ id: Id, title: z.string(), value: CellValue })),
})
export type WidgetData = z.infer<typeof WidgetData>
