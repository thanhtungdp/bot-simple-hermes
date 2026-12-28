import { z } from 'zod'
import { Id } from './common'
import { DATE_UNITS } from './table-values'
import { MAX_GROUP_LEVELS, RecordScope, Sort } from './tables'

export const Measure = z.object({
  field: z.string().min(1).max(80).describe('Cột số hoặc cột tiền'),
  fn: z.enum(['sum', 'avg', 'min', 'max']),
})
export type Measure = z.infer<typeof Measure>
export const RecordSummaryQuery = RecordScope.extend({
  groupBy: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe('Cột chọn một, người, liên kết, đánh dấu hoặc ngày'),
  unit: z.enum(DATE_UNITS).default('day').describe('Cách gom khi groupBy là ngày'),
  measures: z.array(Measure).max(20).default([]),
  order: z
    .enum(['count', 'value', 'key'])
    .default('count')
    .describe('Nhóm nào trước: đông dòng nhất, measures đầu tiên lớn nhất, hoặc mới nhất'),
  top: z.number().int().min(1).max(200).default(200).describe('Nhiều nhất bao nhiêu nhóm'),
})
export type RecordSummaryQuery = z.input<typeof RecordSummaryQuery>

export const SummaryRow = z.object({
  key: z
    .string()
    .nullable()
    .describe(
      'Mã lựa chọn, mã người, mã dòng được liên kết, true/false hoặc ngày. Trống là ô trống',
    ),
  label: z.string(),
  count: z.number().int(),
  values: z.array(z.number().nullable()).describe('Theo đúng thứ tự của measures'),
})
export type SummaryRow = z.infer<typeof SummaryRow>

export const RecordSummary = z.object({
  total: SummaryRow,
  groups: z.array(SummaryRow).describe('Theo thứ tự đã chọn ở order'),
})
export type RecordSummary = z.infer<typeof RecordSummary>

/** Nhiều nhóm hơn mức này thì không ai đọc hết, và cũng nặng máy. */
export const MAX_GROUPS_SHOWN = 5_000
export const RecordGroupsQuery = RecordScope.extend({
  groups: z.array(Sort).min(1).max(MAX_GROUP_LEVELS).describe('Cột đầu ở ngoài cùng'),
  measures: z.array(z.string().min(1).max(80)).max(20).default([]).describe('Cột cần cộng'),
})
export type RecordGroupsQuery = z.input<typeof RecordGroupsQuery>
export const RecordGroup = z.object({
  keys: z
    .array(z.string().nullable())
    .describe('Một giá trị cho mỗi tầng: mã lựa chọn, mã người, ngày, chữ, tên dòng được nối'),
  count: z.number().int(),
  values: z.array(z.number().nullable()).describe('Tổng, theo thứ tự của measures'),
})
export type RecordGroup = z.infer<typeof RecordGroup>
export const RecordGroups = z.object({
  levels: z
    .number()
    .int()
    .describe(
      `Số tầng tính được. Quá ${MAX_GROUPS_SHOWN} nhóm thì bớt tầng trong cùng, có thể còn 0`,
    ),
  exact: z.boolean().describe('Lọc đúng bằng keys thì ra đúng các dòng của nhóm'),
  groups: z.array(RecordGroup).describe('Theo đúng thứ tự dòng khi sắp xếp theo groups'),
})
export type RecordGroups = z.infer<typeof RecordGroups>

/** Tới mức này thì bản đồ nhận từng điểm một lần rồi tự gom, phóng to thu nhỏ không phải hỏi lại. */
export const MAX_PLACES = 20_000
const Latitude = z.number().min(-90).max(90)
const Longitude = z.number().min(-180).max(180)
export const MapBox = z.object({
  south: Latitude,
  west: Longitude,
  north: Latitude,
  east: Longitude,
})
export type MapBox = z.infer<typeof MapBox>
export const RecordPlacesQuery = RecordScope.extend({
  field: z.string().min(1).max(80).describe('Cột vị trí, mã hoặc tên'),
  tint: z.string().min(1).max(80).optional().describe('Cột chọn một để tô màu'),
  box: MapBox.optional().describe(
    'Chỉ trong khung này. `west` lớn hơn `east` là khung vắt qua 180°',
  ),
  zoom: z.number().min(0).max(24).default(4).describe('Mức phóng to, để biết gom dày hay thưa'),
})
export type RecordPlacesQuery = z.input<typeof RecordPlacesQuery>
export const RecordPlace = z.object({
  id: Id.nullable().describe('Mã dòng. Trống khi là nhiều dòng gom lại'),
  title: z.string(),
  lat: z.number(),
  lng: z.number(),
  count: z.number().int(),
  tint: z.string().nullable().describe('Mã lựa chọn của cột tô màu'),
})
export type RecordPlace = z.infer<typeof RecordPlace>
export const RecordPlaces = z.object({
  exact: z
    .boolean()
    .describe(`Đã đủ mọi điểm. Quá ${MAX_PLACES} điểm thì các điểm gần nhau được gom lại`),
  box: MapBox.extend({ east: z.number().min(-180).max(360) })
    .nullable()
    .describe('Khung vừa ôm hết các điểm trả về. `east` lớn hơn 180 là khung vắt qua 180°'),
  places: z.array(RecordPlace),
})
export type RecordPlaces = z.infer<typeof RecordPlaces>
